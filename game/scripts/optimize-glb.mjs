import { NodeIO } from '@gltf-transform/core';
import { dedup, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

/**
 * Optimizes a high-poly GLB model (e.g. from Meshy AI) for real-time WebGL RTS rendering:
 * - Decimates geometry down to a target triangle count via meshoptimizer (sloppy mode).
 * - Strips unused PBR maps (normal / metallicRoughness) unless --keep-pbr is passed.
 * - Disables doubleSided shading and compacts unused vertices/buffers.
 *
 * Usage:
 *   node scripts/optimize-glb.mjs <input.glb> [output.glb] [--triangles 1200] [--keep-pbr]
 */
async function main() {
  const a_args = process.argv.slice(2);
  if (a_args.length === 0 || a_args.includes('--help') || a_args.includes('-h')) {
    console.log(
      'Usage: node scripts/optimize-glb.mjs <input.glb> [output.glb] [--triangles 1200] [--keep-pbr]'
    );
    process.exit(0);
  }

  const a_positional = [];
  let i_targetTriangles = 1200;
  let is_keepPbr = false;

  for (let i_idx = 0; i_idx < a_args.length; i_idx++) {
    const s_arg = a_args[i_idx];
    if (s_arg === '--triangles' && i_idx + 1 < a_args.length) {
      i_targetTriangles = Math.max(100, parseInt(a_args[i_idx + 1], 10) || 1200);
      i_idx++;
    } else if (s_arg === '--keep-pbr') {
      is_keepPbr = true;
    } else if (!s_arg.startsWith('-')) {
      a_positional.push(s_arg);
    }
  }

  const s_inputPath = a_positional[0];
  const s_outputPath = a_positional[1] ?? s_inputPath;
  if (!s_inputPath) {
    console.error('Error: input .glb path is required.');
    process.exit(1);
  }

  await MeshoptSimplifier.ready;

  const o_io = new NodeIO();
  const o_doc = await o_io.read(s_inputPath);
  const o_root = o_doc.getRoot();

  let i_totalBeforeTris = 0;
  let i_totalAfterTris = 0;

  for (const o_mesh of o_root.listMeshes()) {
    for (const o_prim of o_mesh.listPrimitives()) {
      const o_posAccessor = o_prim.getAttribute('POSITION');
      const o_idxAccessor = o_prim.getIndices();
      if (!o_posAccessor || !o_idxAccessor) {
        continue;
      }

      const a_posArray = o_posAccessor.getArray();
      const a_idxArray = o_idxAccessor.getArray();
      if (!(a_posArray instanceof Float32Array) || !a_idxArray) {
        continue;
      }

      const i_beforeTris = Math.floor(a_idxArray.length / 3);
      i_totalBeforeTris += i_beforeTris;

      if (i_beforeTris <= i_targetTriangles) {
        i_totalAfterTris += i_beforeTris;
        continue;
      }

      const a_indicesUint =
        a_idxArray instanceof Uint32Array ? a_idxArray : Uint32Array.from(a_idxArray);
      const i_targetIndices = i_targetTriangles * 3;
      const f_targetError = 0.08;

      const [a_simplifiedIndices] = MeshoptSimplifier.simplifySloppy(
        a_indicesUint,
        a_posArray,
        3,
        null,
        i_targetIndices,
        f_targetError
      );

      // Remap vertex attributes to drop unreferenced vertices.
      const i_vertCount = o_posAccessor.getCount();
      const a_remap = new Int32Array(i_vertCount).fill(-1);
      const a_usedOldIndices = [];
      const a_newIndices = new Uint32Array(a_simplifiedIndices.length);

      for (let i_pos = 0; i_pos < a_simplifiedIndices.length; i_pos++) {
        const i_oldVert = a_simplifiedIndices[i_pos];
        let i_newVert = a_remap[i_oldVert];
        if (i_newVert === -1) {
          i_newVert = a_usedOldIndices.length;
          a_remap[i_oldVert] = i_newVert;
          a_usedOldIndices.push(i_oldVert);
        }
        a_newIndices[i_pos] = i_newVert;
      }

      const i_newVertCount = a_usedOldIndices.length;
      for (const s_semantic of o_prim.listSemantics()) {
        const o_attr = o_prim.getAttribute(s_semantic);
        if (!o_attr) {
          continue;
        }
        const a_oldData = o_attr.getArray();
        if (!a_oldData) {
          continue;
        }
        const i_elemSize = o_attr.getElementSize();
        const o_ArrayCtor = a_oldData.constructor;
        const a_newData = new o_ArrayCtor(i_newVertCount * i_elemSize);
        for (let i_newIdx = 0; i_newIdx < i_newVertCount; i_newIdx++) {
          const i_oldIdx = a_usedOldIndices[i_newIdx];
          for (let i_comp = 0; i_comp < i_elemSize; i_comp++) {
            a_newData[i_newIdx * i_elemSize + i_comp] = a_oldData[i_oldIdx * i_elemSize + i_comp];
          }
        }
        o_attr.setArray(a_newData);
      }

      const a_compactIndices =
        i_newVertCount <= 65535 ? Uint16Array.from(a_newIndices) : a_newIndices;
      o_idxAccessor.setArray(a_compactIndices);
      i_totalAfterTris += Math.floor(a_compactIndices.length / 3);
    }
  }

  for (const o_mat of o_root.listMaterials()) {
    o_mat.setDoubleSided(false);
    if (!is_keepPbr) {
      o_mat.setNormalTexture(null);
      o_mat.setMetallicRoughnessTexture(null);
      o_mat.setOcclusionTexture(null);
      o_mat.setMetallicFactor(0);
      o_mat.setRoughnessFactor(1);
    }
  }

  await o_doc.transform(prune(), dedup());
  await o_io.write(s_outputPath, o_doc);

  console.log(
    `[optimize-glb] ${s_inputPath} -> ${s_outputPath} | triangles: ${i_totalBeforeTris} -> ${i_totalAfterTris}`
  );
}

main().catch((e_error) => {
  console.error('[optimize-glb] Failed:', e_error);
  process.exit(1);
});
