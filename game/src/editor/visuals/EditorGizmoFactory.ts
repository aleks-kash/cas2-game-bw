import '@babylonjs/core/Meshes/thinInstanceMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';

/**
 * Создаёт, хранит и освобождает служебные 3D-меши и материалы редактора карт.
 */
export class EditorGizmoFactory {
  public readonly o_nodeMarkerMesh: Mesh;
  public readonly a_nodeMatrices: Float32Array;
  public readonly o_selectedNodeMesh: Mesh;
  public readonly o_anchorNodeMesh: Mesh;
  public readonly o_anchorBubbleMesh: Mesh;
  public readonly o_campCenterNodeMesh: Mesh;
  public readonly o_widthNodeMesh: Mesh;
  public readonly o_dragPreviewMesh: Mesh;
  public readonly o_towerGhostMesh: Mesh;
  public readonly o_towerGhostMat: StandardMaterial;
  public readonly o_entityGhostMesh: Mesh;
  public readonly o_entityGhostMat: StandardMaterial;
  public readonly o_entitySelectRingMesh: Mesh;
  public readonly o_brushRingMesh: Mesh;
  public readonly o_outlineMat: StandardMaterial;

  public constructor(o_scene: Scene, i_maxNodes: number) {
    const o_markerMat = new StandardMaterial('editor_node_mat', o_scene);
    o_markerMat.emissiveColor = new Color3(1.0, 0.45, 0.15);
    o_markerMat.diffuseColor = new Color3(1.0, 0.45, 0.15);
    o_markerMat.disableLighting = true;
    o_markerMat.freeze();

    o_scene.setRenderingAutoClearDepthStencil(1, true, false, false);

    this.o_nodeMarkerMesh = MeshBuilder.CreateSphere(
      'editor_node_marker',
      { diameter: 1.5, segments: 6 },
      o_scene
    );
    this.o_nodeMarkerMesh.position.y = 0.75;
    this.o_nodeMarkerMesh.bakeCurrentTransformIntoVertices();
    this.o_nodeMarkerMesh.material = o_markerMat;
    this.o_nodeMarkerMesh.isPickable = false;
    this.o_nodeMarkerMesh.alwaysSelectAsActiveMesh = true;
    this.o_nodeMarkerMesh.renderingGroupId = 1;

    this.a_nodeMatrices = new Float32Array(i_maxNodes * 16);
    this.o_nodeMarkerMesh.thinInstanceSetBuffer('matrix', this.a_nodeMatrices, 16, false);
    this.o_nodeMarkerMesh.thinInstanceCount = 0;
    this.o_nodeMarkerMesh.setEnabled(false);

    const o_selectedNodeMat = new StandardMaterial('editor_selected_node_mat', o_scene);
    o_selectedNodeMat.emissiveColor = new Color3(0.08, 0.52, 1.0);
    o_selectedNodeMat.diffuseColor = new Color3(0.08, 0.52, 1.0);
    o_selectedNodeMat.disableLighting = true;
    o_selectedNodeMat.freeze();

    this.o_selectedNodeMesh = MeshBuilder.CreateSphere(
      'editor_selected_node_marker',
      { diameter: 1.75, segments: 8 },
      o_scene
    );
    this.o_selectedNodeMesh.position.y = 0.88;
    this.o_selectedNodeMesh.material = o_selectedNodeMat;
    this.o_selectedNodeMesh.isPickable = false;
    this.o_selectedNodeMesh.renderingGroupId = 1;
    this.o_selectedNodeMesh.setEnabled(false);

    const o_anchorMat = new StandardMaterial('editor_anchor_node_mat', o_scene);
    o_anchorMat.emissiveColor = new Color3(1.0, 0.92, 0.35);
    o_anchorMat.diffuseColor = new Color3(1.0, 0.92, 0.35);
    o_anchorMat.disableLighting = true;
    o_anchorMat.freeze();

    this.o_anchorNodeMesh = MeshBuilder.CreateSphere(
      'editor_center_anchor_node',
      { diameter: 1.65, segments: 8 },
      o_scene
    );
    this.o_anchorNodeMesh.material = o_anchorMat;
    this.o_anchorNodeMesh.isPickable = false;
    this.o_anchorNodeMesh.alwaysSelectAsActiveMesh = true;
    this.o_anchorNodeMesh.renderingGroupId = 1;
    const a_anchorInit = new Float32Array(16 * 10);
    this.o_anchorNodeMesh.thinInstanceSetBuffer('matrix', a_anchorInit, 16, false);
    this.o_anchorNodeMesh.thinInstanceCount = 0;
    this.o_anchorNodeMesh.setEnabled(false);

    const o_bubbleMat = new StandardMaterial('editor_anchor_bubble_mat', o_scene);
    o_bubbleMat.emissiveColor = new Color3(0.88, 0.96, 0.90);
    o_bubbleMat.diffuseColor = new Color3(0.88, 0.96, 0.90);
    o_bubbleMat.disableLighting = true;
    o_bubbleMat.alpha = 0.24;
    o_bubbleMat.freeze();

    this.o_anchorBubbleMesh = MeshBuilder.CreateSphere(
      'editor_anchor_bubble',
      { diameter: 3.1, segments: 12 },
      o_scene
    );
    this.o_anchorBubbleMesh.material = o_bubbleMat;
    this.o_anchorBubbleMesh.isPickable = false;
    this.o_anchorBubbleMesh.alwaysSelectAsActiveMesh = true;
    this.o_anchorBubbleMesh.renderingGroupId = 1;
    const a_bubbleInit = new Float32Array(16 * 10);
    this.o_anchorBubbleMesh.thinInstanceSetBuffer('matrix', a_bubbleInit, 16, false);
    this.o_anchorBubbleMesh.thinInstanceCount = 0;
    this.o_anchorBubbleMesh.setEnabled(false);

    const o_campCenterMat = new StandardMaterial('editor_camp_center_mat', o_scene);
    o_campCenterMat.emissiveColor = new Color3(1.0, 0.85, 0.15);
    o_campCenterMat.diffuseColor = new Color3(1.0, 0.85, 0.15);
    o_campCenterMat.disableLighting = true;
    o_campCenterMat.freeze();

    this.o_campCenterNodeMesh = MeshBuilder.CreateSphere(
      'editor_camp_center_node',
      { diameter: 1.7, segments: 8 },
      o_scene
    );
    this.o_campCenterNodeMesh.material = o_campCenterMat;
    this.o_campCenterNodeMesh.isPickable = false;
    this.o_campCenterNodeMesh.alwaysSelectAsActiveMesh = true;
    this.o_campCenterNodeMesh.renderingGroupId = 1;
    const a_campCenterInit = new Float32Array(16 * 32);
    this.o_campCenterNodeMesh.thinInstanceSetBuffer('matrix', a_campCenterInit, 16, false);
    this.o_campCenterNodeMesh.thinInstanceCount = 0;
    this.o_campCenterNodeMesh.setEnabled(false);

    const o_widthMat = new StandardMaterial('editor_width_node_mat', o_scene);
    o_widthMat.emissiveColor = new Color3(0.78, 0.25, 0.95);
    o_widthMat.diffuseColor = new Color3(0.78, 0.25, 0.95);
    o_widthMat.disableLighting = true;
    o_widthMat.freeze();

    const o_shaft = MeshBuilder.CreateCylinder(
      'editor_width_arrow_shaft',
      { height: 1.0, diameter: 0.32, tessellation: 8 },
      o_scene
    );
    o_shaft.rotation.z = -Math.PI / 2;
    o_shaft.position.x = 0.5;
    o_shaft.bakeCurrentTransformIntoVertices();

    const o_head = MeshBuilder.CreateCylinder(
      'editor_width_arrow_head',
      { height: 0.85, diameterTop: 0, diameterBottom: 0.9, tessellation: 10 },
      o_scene
    );
    o_head.rotation.z = -Math.PI / 2;
    o_head.position.x = 1.35;
    o_head.bakeCurrentTransformIntoVertices();

    this.o_widthNodeMesh = Mesh.MergeMeshes(
      [o_shaft, o_head],
      true,
      true,
      undefined,
      false,
      false
    )!;
    this.o_widthNodeMesh.name = 'editor_width_node_marker';
    this.o_widthNodeMesh.material = o_widthMat;
    this.o_widthNodeMesh.isPickable = false;
    this.o_widthNodeMesh.alwaysSelectAsActiveMesh = true;
    this.o_widthNodeMesh.renderingGroupId = 1;
    const a_widthInit = new Float32Array(16 * i_maxNodes);
    this.o_widthNodeMesh.thinInstanceSetBuffer('matrix', a_widthInit, 16, false);
    this.o_widthNodeMesh.thinInstanceCount = 0;
    this.o_widthNodeMesh.setEnabled(false);

    const o_previewMat = new StandardMaterial('editor_drag_preview_mat', o_scene);
    o_previewMat.emissiveColor = new Color3(0.4, 1.0, 0.55);
    o_previewMat.diffuseColor = new Color3(0.4, 1.0, 0.55);
    o_previewMat.disableLighting = true;
    o_previewMat.alpha = 0.85;
    o_previewMat.freeze();

    this.o_dragPreviewMesh = MeshBuilder.CreateTorus(
      'editor_drag_preview',
      { diameter: 2.6, thickness: 0.22, tessellation: 18 },
      o_scene
    );
    this.o_dragPreviewMesh.position.y = 0.2;
    this.o_dragPreviewMesh.material = o_previewMat;
    this.o_dragPreviewMesh.isPickable = false;
    this.o_dragPreviewMesh.setEnabled(false);

    this.o_towerGhostMat = new StandardMaterial('editor_tower_ghost_mat', o_scene);
    this.o_towerGhostMat.alpha = 0.55;
    this.o_towerGhostMat.specularColor = Color3.Black();
    this.o_towerGhostMat.disableLighting = true;

    const o_ghostBody = MeshBuilder.CreateCylinder(
      'editor_tower_ghost_body',
      { height: 4.0, diameterBottom: 2.4, diameterTop: 2.0, tessellation: 12 },
      o_scene
    );
    o_ghostBody.position.y = 2.0;
    o_ghostBody.bakeCurrentTransformIntoVertices();

    const o_ghostRoof = MeshBuilder.CreateCylinder(
      'editor_tower_ghost_roof',
      { height: 1.8, diameterBottom: 2.7, diameterTop: 0, tessellation: 12 },
      o_scene
    );
    o_ghostRoof.position.y = 4.9;
    o_ghostRoof.bakeCurrentTransformIntoVertices();

    const o_mergedGhost = Mesh.MergeMeshes([o_ghostBody, o_ghostRoof], true, true, undefined, false, false);
    if (!o_mergedGhost) {
      throw new Error('Не удалось создать призрак башни');
    }
    this.o_towerGhostMesh = o_mergedGhost;
    this.o_towerGhostMesh.name = 'editor_tower_ghost';
    this.o_towerGhostMesh.material = this.o_towerGhostMat;
    this.o_towerGhostMesh.isPickable = false;
    this.o_towerGhostMesh.setEnabled(false);

    this.o_entityGhostMat = new StandardMaterial('editor_entity_ghost_mat', o_scene);
    this.o_entityGhostMat.alpha = 0.55;
    this.o_entityGhostMat.specularColor = Color3.Black();
    this.o_entityGhostMat.disableLighting = true;

    const o_entBody = MeshBuilder.CreateCylinder(
      'editor_entity_ghost_body',
      { height: 1.5, diameterBottom: 0.9, diameterTop: 0.7, tessellation: 12 },
      o_scene
    );
    o_entBody.position.y = 0.75;
    o_entBody.bakeCurrentTransformIntoVertices();

    const o_entHead = MeshBuilder.CreateSphere(
      'editor_entity_ghost_head',
      { diameter: 0.65, segments: 10 },
      o_scene
    );
    o_entHead.position.y = 1.8;
    o_entHead.bakeCurrentTransformIntoVertices();

    const o_mergedEntGhost = Mesh.MergeMeshes([o_entBody, o_entHead], true, true, undefined, false, false);
    if (!o_mergedEntGhost) {
      throw new Error('Не удалось создать призрак сущности');
    }
    this.o_entityGhostMesh = o_mergedEntGhost;
    this.o_entityGhostMesh.name = 'editor_entity_ghost';
    this.o_entityGhostMesh.material = this.o_entityGhostMat;
    this.o_entityGhostMesh.isPickable = false;
    this.o_entityGhostMesh.setEnabled(false);

    const o_entRingMat = new StandardMaterial('editor_entity_select_ring_mat', o_scene);
    o_entRingMat.emissiveColor = new Color3(0.25, 0.85, 1.0);
    o_entRingMat.diffuseColor = new Color3(0.25, 0.85, 1.0);
    o_entRingMat.disableLighting = true;
    o_entRingMat.freeze();

    this.o_entitySelectRingMesh = MeshBuilder.CreateTorus(
      'editor_entity_select_ring',
      { diameter: 2.2, thickness: 0.12, tessellation: 32 },
      o_scene
    );
    this.o_entitySelectRingMesh.material = o_entRingMat;
    this.o_entitySelectRingMesh.isPickable = false;
    this.o_entitySelectRingMesh.setEnabled(false);

    this.o_brushRingMesh = MeshBuilder.CreateTorus(
      'editor_brush_ring',
      { diameter: 2, thickness: 0.08, tessellation: 28 },
      o_scene
    );
    this.o_brushRingMesh.position.y = 0.22;
    this.o_brushRingMesh.material = o_previewMat;
    this.o_brushRingMesh.isPickable = false;
    this.o_brushRingMesh.setEnabled(false);

    this.o_outlineMat = new StandardMaterial('editor_grabbed_outline_mat', o_scene);
    this.o_outlineMat.emissiveColor = new Color3(1.0, 0.85, 0.2);
    this.o_outlineMat.diffuseColor = new Color3(1.0, 0.85, 0.2);
    this.o_outlineMat.disableLighting = true;
    this.o_outlineMat.alpha = 0.16;
    this.o_outlineMat.freeze();
  }

  public dispose(): void {
    this.o_anchorNodeMesh.dispose();
    this.o_anchorBubbleMesh.dispose();
    this.o_campCenterNodeMesh.dispose();
    this.o_widthNodeMesh.dispose();
    this.o_selectedNodeMesh.dispose();
    this.o_brushRingMesh.dispose();
    this.o_dragPreviewMesh.dispose();
    this.o_towerGhostMesh.dispose(false, true);
    this.o_entityGhostMesh.dispose(false, true);
    this.o_entitySelectRingMesh.dispose(false, true);
    this.o_nodeMarkerMesh.dispose();
  }
}

