import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { IMapPoint, MapLayout } from '../../map/MapLayout';
import { StripMeshHelper } from '../../map/StripMeshHelper';

export interface IWidthHandleLike {
  o_point: IMapPoint;
  sid_widthOwner?: string;
  sid_widthSide?: string;
  i_index: number;
  i_subIndex?: number;
}

/**
 * Управляет отображением thin-instance маркеров (якоря, ручки ширины, узлы) в редакторе карты.
 */
export class MapMarkerRenderer {
  private readonly o_scratchMatrix = new Matrix();
  private o_grabbedOutlineMesh: Mesh | null = null;

  public refreshAnchorMarkers(
    is_open: boolean,
    o_anchorNodeMesh: Mesh,
    o_anchorBubbleMesh: Mesh,
    a_baseAnchors: readonly IMapPoint[]
  ): void {
    if (!is_open) {
      o_anchorNodeMesh.thinInstanceCount = 0;
      o_anchorNodeMesh.setEnabled(false);
      o_anchorBubbleMesh.thinInstanceCount = 0;
      o_anchorBubbleMesh.setEnabled(false);
      return;
    }
    o_anchorNodeMesh.setEnabled(true);
    o_anchorBubbleMesh.setEnabled(true);

    const a_anchors: IMapPoint[] = [{ f_x: 0, f_z: 0 }, ...a_baseAnchors];
    const a_matrices = new Float32Array(a_anchors.length * 16);
    for (let i_idx = 0; i_idx < a_anchors.length; i_idx++) {
      Matrix.TranslationToRef(a_anchors[i_idx].f_x, 0.85, a_anchors[i_idx].f_z, this.o_scratchMatrix);
      this.o_scratchMatrix.copyToArray(a_matrices, i_idx * 16);
    }
    o_anchorNodeMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_anchorNodeMesh.thinInstanceCount = a_anchors.length;
    o_anchorBubbleMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_anchorBubbleMesh.thinInstanceCount = a_anchors.length;
  }

  public refreshWidthMarkers(
    is_open: boolean,
    o_widthNodeMesh: Mesh,
    i_maxNodes: number,
    o_layout: MapLayout,
    a_handles: readonly IWidthHandleLike[],
    fn_getSegmentNormal: (a_points: readonly IMapPoint[], i_idx: number) => { f_nx: number; f_nz: number }
  ): void {
    if (!is_open) {
      o_widthNodeMesh.thinInstanceCount = 0;
      o_widthNodeMesh.setEnabled(false);
      return;
    }
    o_widthNodeMesh.setEnabled(true);

    const i_count = Math.min(i_maxNodes, a_handles.length);
    const a_matrices = new Float32Array(i_count * 16);
    for (let i_idx = 0; i_idx < i_count; i_idx++) {
      const o_handle = a_handles[i_idx];
      const o_pt = o_handle.o_point;
      let f_nx = 1;
      let f_nz = 0;
      if (o_handle.sid_widthOwner === 'river') {
        const o_n = fn_getSegmentNormal(o_layout.o_data.a_riverPoints, o_handle.i_subIndex ?? 0);
        const f_sign = o_handle.sid_widthSide === 'left' ? 1 : -1;
        f_nx = o_n.f_nx * f_sign;
        f_nz = o_n.f_nz * f_sign;
      } else if (o_handle.sid_widthOwner === 'lane') {
        const o_lane = o_layout.o_data.a_lanes[o_handle.i_index];
        if (o_lane) {
          const o_n = fn_getSegmentNormal(o_lane.a_points, o_handle.i_subIndex ?? 0);
          const f_sign = o_handle.sid_widthSide === 'left' ? 1 : -1;
          f_nx = o_n.f_nx * f_sign;
          f_nz = o_n.f_nz * f_sign;
        }
      } else if (o_handle.sid_widthOwner === 'camp') {
        const o_camp = o_layout.o_data.a_camps[o_handle.i_index];
        const o_sec = o_camp?.a_edgeSectors?.[o_handle.i_subIndex ?? 0];
        if (o_sec) {
          let f_delta = o_sec.f_angleB - o_sec.f_angleA;
          while (f_delta > Math.PI) f_delta -= Math.PI * 2;
          while (f_delta < -Math.PI) f_delta += Math.PI * 2;
          const f_midAngle = o_sec.f_angleA + f_delta * 0.5;
          f_nx = Math.cos(f_midAngle);
          f_nz = Math.sin(f_midAngle);
        }
      }
      const f_angle = Math.atan2(-f_nz, f_nx);
      Matrix.RotationYToRef(f_angle, this.o_scratchMatrix);
      this.o_scratchMatrix.setTranslationFromFloats(o_pt.f_x, 0.85, o_pt.f_z);
      this.o_scratchMatrix.copyToArray(a_matrices, i_idx * 16);
    }
    o_widthNodeMesh.thinInstanceSetBuffer('matrix', a_matrices, 16, false);
    o_widthNodeMesh.thinInstanceCount = i_count;
  }

  public refreshNodeMarkers(
    is_open: boolean,
    o_nodeMarkerMesh: Mesh,
    o_campCenterNodeMesh: Mesh,
    i_maxNodes: number,
    a_nodeMatrices: Float32Array,
    o_layout: MapLayout,
    o_widthOnlyPoints: ReadonlySet<IMapPoint>
  ): void {
    if (!is_open) {
      o_nodeMarkerMesh.thinInstanceCount = 0;
      o_nodeMarkerMesh.setEnabled(false);
      o_campCenterNodeMesh.thinInstanceCount = 0;
      o_campCenterNodeMesh.setEnabled(false);
      return;
    }
    o_nodeMarkerMesh.setEnabled(true);
    o_campCenterNodeMesh.setEnabled(true);

    let i_count = 0;
    const fn_pushMarker = (f_x: number, f_z: number): void => {
      if (i_count >= i_maxNodes) {
        return;
      }
      Matrix.TranslationToRef(f_x, 0, f_z, this.o_scratchMatrix);
      this.o_scratchMatrix.copyToArray(a_nodeMatrices, i_count * 16);
      i_count++;
    };

    for (const o_pt of o_layout.o_data.a_riverPoints) {
      if (!o_widthOnlyPoints.has(o_pt)) {
        fn_pushMarker(o_pt.f_x, o_pt.f_z);
      }
    }
    for (const o_lane of o_layout.o_data.a_lanes) {
      for (const o_pt of o_lane.a_points) {
        if (!o_widthOnlyPoints.has(o_pt)) {
          fn_pushMarker(o_pt.f_x, o_pt.f_z);
        }
      }
    }
    const a_campCenterMatrices = new Float32Array(Math.min(32, o_layout.o_data.a_camps.length) * 16);
    let i_campCenterCount = 0;
    for (const o_camp of o_layout.o_data.a_camps) {
      if (i_campCenterCount < 32) {
        Matrix.TranslationToRef(o_camp.o_position.f_x, 0.85, o_camp.o_position.f_z, this.o_scratchMatrix);
        this.o_scratchMatrix.copyToArray(a_campCenterMatrices, i_campCenterCount * 16);
        i_campCenterCount++;
      }
      const f_rad = o_camp.f_radius;
      for (const o_sec of o_camp.a_edgeSectors ?? []) {
        fn_pushMarker(
          o_camp.o_position.f_x + Math.cos(o_sec.f_angleA) * f_rad,
          o_camp.o_position.f_z + Math.sin(o_sec.f_angleA) * f_rad
        );
        fn_pushMarker(
          o_camp.o_position.f_x + Math.cos(o_sec.f_angleB) * f_rad,
          o_camp.o_position.f_z + Math.sin(o_sec.f_angleB) * f_rad
        );
      }
    }

    o_nodeMarkerMesh.thinInstanceCount = i_count;
    if (i_count > 0) {
      o_nodeMarkerMesh.thinInstanceBufferUpdated('matrix');
    }
    o_campCenterNodeMesh.thinInstanceCount = i_campCenterCount;
    if (i_campCenterCount > 0) {
      o_campCenterNodeMesh.thinInstanceSetBuffer('matrix', a_campCenterMatrices, 16, false);
      o_campCenterNodeMesh.thinInstanceBufferUpdated('matrix');
    }
  }

  public hideGrabbedOutline(): void {
    if (this.o_grabbedOutlineMesh) {
      this.o_grabbedOutlineMesh.dispose();
      this.o_grabbedOutlineMesh = null;
    }
  }

  public showGrabbedOutline(
    o_scene: Scene,
    o_layout: MapLayout,
    o_outlineMat: StandardMaterial,
    o_hit: { sid_kind: string; i_index: number; o_point: IMapPoint },
    is_nodeTarget: boolean
  ): void {
    this.hideGrabbedOutline();

    let o_proxy: Mesh | null = null;
    if (o_hit.sid_kind === 'tree') {
      const o_trunk = MeshBuilder.CreateCylinder(
        'outline_tree_trunk',
        { diameterTop: 0.4, diameterBottom: 0.65, height: 1.8, tessellation: 5 },
        o_scene
      );
      o_trunk.position.y = 0.9;
      o_trunk.bakeCurrentTransformIntoVertices();
      const o_crownLower = MeshBuilder.CreateCylinder(
        'outline_tree_lower',
        { diameterTop: 0.5, diameterBottom: 2.6, height: 2.3, tessellation: 6 },
        o_scene
      );
      o_crownLower.position.y = 2.55;
      o_crownLower.bakeCurrentTransformIntoVertices();
      const o_crownUpper = MeshBuilder.CreateCylinder(
        'outline_tree_upper',
        { diameterTop: 0.1, diameterBottom: 1.9, height: 1.9, tessellation: 6 },
        o_scene
      );
      o_crownUpper.position.y = 3.9;
      o_crownUpper.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_trunk, o_crownLower, o_crownUpper], true, true);
      if (o_proxy) {
        const o_tree = o_layout.o_data.a_trees[o_hit.i_index];
        o_proxy.scaling.set(o_tree.f_scale, o_tree.f_scaleY, o_tree.f_scale);
        o_proxy.rotation.y = o_tree.f_rotY;
      }
    } else if (o_hit.sid_kind === 'rock') {
      o_proxy = MeshBuilder.CreateIcoSphere(
        'outline_rock',
        { radius: 0.75, subdivisions: 1, flat: true },
        o_scene
      );
      const o_rock = o_layout.o_data.a_rocks[o_hit.i_index];
      o_proxy.scaling.set(o_rock.f_scaleX, o_rock.f_scaleY, o_rock.f_scaleZ);
      o_proxy.rotation.y = o_rock.f_rotY;
      o_proxy.position.y = o_rock.f_scaleY * 0.28;
    } else if (o_hit.sid_kind === 'tower') {
      const o_body = MeshBuilder.CreateCylinder(
        'outline_tower_body',
        { diameterTop: 1.5, diameterBottom: 2.0, height: 3.4, tessellation: 8 },
        o_scene
      );
      o_body.position.y = 1.7;
      o_body.bakeCurrentTransformIntoVertices();
      const o_crown = MeshBuilder.CreateCylinder(
        'outline_tower_crown',
        { diameterTop: 0.25, diameterBottom: 2.1, height: 1.5, tessellation: 8 },
        o_scene
      );
      o_crown.position.y = 4.15;
      o_crown.bakeCurrentTransformIntoVertices();
      o_proxy = Mesh.MergeMeshes([o_body, o_crown], true, true);
    } else if (o_hit.sid_kind === 'lane_node') {
      const o_lane = o_layout.o_data.a_lanes[o_hit.i_index];
      if (o_lane && o_lane.a_points.length >= 2) {
        o_proxy = StripMeshHelper.createStrip(
          'outline_lane',
          o_lane.a_points,
          o_lane.f_width,
          0.09,
          o_scene
        );
      }
    } else if (o_hit.sid_kind === 'river_node') {
      if (o_layout.o_data.a_riverPoints.length >= 2) {
        o_proxy = StripMeshHelper.createStrip(
          'outline_river',
          o_layout.o_data.a_riverPoints,
          o_layout.o_data.f_riverWidth,
          0.10,
          o_scene
        );
      }
    } else if (o_hit.sid_kind === 'base') {
      const o_base = o_layout.o_data.a_bases[o_hit.i_index];
      o_proxy = MeshBuilder.CreateCylinder(
        'outline_base',
        { diameter: o_layout.o_data.f_baseStubRadius * 2, height: 0.25, tessellation: 24 },
        o_scene
      );
      o_proxy.position.set(o_base.o_position.f_x, 0.14, o_base.o_position.f_z);
    } else if (o_hit.sid_kind === 'center_plaza') {
      o_proxy = MeshBuilder.CreateCylinder(
        'outline_center_plaza',
        { diameter: o_layout.o_data.f_centerRadius * 2, height: 0.14, tessellation: 20 },
        o_scene
      );
      o_proxy.position.y = 0.09;
      o_proxy.bakeCurrentTransformIntoVertices();
    } else {
      o_proxy = MeshBuilder.CreateSphere(
        'outline_node',
        { diameter: 1.7, segments: 6 },
        o_scene
      );
      o_proxy.position.y = 0.85;
    }

    if (!o_proxy) {
      return;
    }

    if (!is_nodeTarget) {
      o_proxy.position.x = o_hit.o_point.f_x;
      o_proxy.position.z = o_hit.o_point.f_z;
    }
    o_proxy.material = o_outlineMat;
    o_proxy.isPickable = false;
    o_proxy.renderOutline = true;
    o_proxy.outlineColor = new Color3(0.05, 0.48, 1.0);
    o_proxy.outlineWidth = 0.32;
    this.o_grabbedOutlineMesh = o_proxy;
  }
}

