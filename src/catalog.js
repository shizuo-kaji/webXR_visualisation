// Counts describe the source polyhedra, not the triangulated GLB meshes.
// Split files are viewed individually. Keep IDs stable for shared model links.
export const MODELS = [
  {
    "id": "flat-torus",
    "title": "Flat torus",
    "subtitle": "Orientable · genus 1",
    "category": "orientable",
    "genus": 1,
    "vertices": null,
    "file": "./constant_curvature_polyhedra/flat_torus.glb",
    "note": "An orientable polyhedral surface of genus 1. Rotate it to explore how its faces overlap.",
    "ja": {
      "title": "平坦トーラス",
      "subtitle": "向き付け可能 · 種数 1",
      "note": "向き付け可能な種数 1 の多面体曲面。回転させて面の重なりを観察できます。"
    }
  },
  {
    "id": "orientable-g1",
    "title": "Torus · 9 vertices",
    "subtitle": "Orientable · genus 1",
    "category": "orientable",
    "genus": 1,
    "vertices": 9,
    "file": "./constant_curvature_polyhedra/Orientable_g1_v9.glb",
    "note": "The same shape as the flat torus, stored at a different scale. Sizes are normalized for viewing.",
    "ja": {
      "title": "トーラス · 9 頂点",
      "subtitle": "向き付け可能 · 種数 1",
      "note": "平坦トーラスと同じ形状で、元データの尺度が異なるモデルです。表示時には大きさを揃えています。"
    }
  },
  {
    "id": "orientable-g2",
    "title": "Orientable · genus 2",
    "subtitle": "Orientable · genus 2",
    "category": "orientable",
    "genus": 2,
    "vertices": 24,
    "file": "./constant_curvature_polyhedra/Orientable_g2_v24.glb",
    "note": "The original polyhedron has 24 vertices. Switch between surface and edge views to explore its structure.",
    "ja": {
      "title": "向き付け可能 · 種数 2",
      "subtitle": "向き付け可能 · 種数 2",
      "note": "元の多面体の頂点数は 24。面と稜線の表示を切り替えて構造を観察できます。"
    }
  },
  {
    "id": "orientable-g3",
    "title": "Orientable · genus 3",
    "subtitle": "Orientable · genus 3",
    "category": "orientable",
    "genus": 3,
    "vertices": 24,
    "file": "./constant_curvature_polyhedra/Orientable_g3_v24.glb",
    "note": "The original polyhedron has 24 vertices. Polyhedral surfaces may include self-intersections.",
    "ja": {
      "title": "向き付け可能 · 種数 3",
      "subtitle": "向き付け可能 · 種数 3",
      "note": "元の多面体の頂点数は 24。自己交差を含み得る多面体曲面です。"
    }
  },
  {
    "id": "orientable-g6",
    "title": "Orientable · genus 6",
    "subtitle": "Orientable · genus 6",
    "category": "orientable",
    "genus": 6,
    "vertices": 36,
    "file": "./constant_curvature_polyhedra/Orientable_g6_v36.glb",
    "note": "The original polyhedron has 36 vertices. Explore the overlapping faces from different angles.",
    "ja": {
      "title": "向き付け可能 · 種数 6",
      "subtitle": "向き付け可能 · 種数 6",
      "note": "元の多面体の頂点数は 36。複雑に重なる面をさまざまな方向から観察できます。"
    }
  },
  {
    "id": "nonorientable-g1",
    "title": "Real projective plane",
    "subtitle": "Non-orientable · genus 1",
    "category": "nonorientable",
    "genus": 1,
    "vertices": 6,
    "file": "./constant_curvature_polyhedra/Non_Orientable_g1_v6.glb",
    "note": "A non-orientable surface of genus 1. The source polyhedron is a tetrahemihexahedron with 6 vertices.",
    "ja": {
      "title": "実射影平面",
      "subtitle": "向き付け不可能 · 種数 1",
      "note": "向き付け不可能な種数 1 の曲面。元の多面体は tetrahemihexahedron で、頂点数は 6 です。"
    }
  },
  {
    "id": "nonorientable-g2",
    "title": "Klein bottle · partial model",
    "subtitle": "Non-orientable · genus 2",
    "category": "nonorientable",
    "genus": 2,
    "vertices": 9,
    "file": "./constant_curvature_polyhedra/Non_Orientable_g2_v9_part.glb",
    "note": "A part of the Klein bottle model. This individual part does not necessarily form a closed surface.",
    "ja": {
      "title": "クラインの壺 · 部分モデル",
      "subtitle": "向き付け不可能 · 種数 2",
      "note": "クラインの壺に対応する分割データです。表示する部分単体が閉曲面であることは意味しません。"
    }
  },
  {
    "id": "nonorientable-g3-part1",
    "title": "Genus 3 · part 1/2",
    "subtitle": "Non-orientable · part 1 of 2",
    "category": "nonorientable",
    "genus": 3,
    "vertices": 18,
    "file": "./constant_curvature_polyhedra/Non_Orientable_g3_v18_part_1_2.glb",
    "note": "Part 1 of a two-part model. The 18 vertices belong to the complete source polyhedron.",
    "ja": {
      "title": "種数 3 · パート 1/2",
      "subtitle": "向き付け不可能 · 種数 3",
      "note": "2 つの部分に分かれたモデルのパート 1。18 は元の多面体全体の頂点数です。"
    }
  },
  {
    "id": "nonorientable-g3-part2",
    "title": "Genus 3 · part 2/2",
    "subtitle": "Non-orientable · part 2 of 2",
    "category": "nonorientable",
    "genus": 3,
    "vertices": 18,
    "file": "./constant_curvature_polyhedra/Non_Orientable_g3_v18_part_2_2.glb",
    "note": "Part 2 of a two-part model. The 18 vertices belong to the complete source polyhedron.",
    "ja": {
      "title": "種数 3 · パート 2/2",
      "subtitle": "向き付け不可能 · 種数 3",
      "note": "2 つの部分に分かれたモデルのパート 2。18 は元の多面体全体の頂点数です。"
    }
  },
  {
    "id": "nonorientable-g4-part1",
    "title": "Genus 4 · part 1/2",
    "subtitle": "Non-orientable · part 1 of 2",
    "category": "nonorientable",
    "genus": 4,
    "vertices": 24,
    "file": "./constant_curvature_polyhedra/Non_Orientable_g4_v24_part_1_2.glb",
    "note": "Part 1 of a two-part model. The 24 vertices belong to the complete source polyhedron.",
    "ja": {
      "title": "種数 4 · パート 1/2",
      "subtitle": "向き付け不可能 · 種数 4",
      "note": "2 つの部分に分かれたモデルのパート 1。24 は元の多面体全体の頂点数です。"
    }
  },
  {
    "id": "nonorientable-g4-part2",
    "title": "Genus 4 · part 2/2",
    "subtitle": "Non-orientable · part 2 of 2",
    "category": "nonorientable",
    "genus": 4,
    "vertices": 24,
    "file": "./constant_curvature_polyhedra/Non_Orientable_g4_v24_part_2_2.glb",
    "note": "Part 2 of a two-part model. The 24 vertices belong to the complete source polyhedron.",
    "ja": {
      "title": "種数 4 · パート 2/2",
      "subtitle": "向き付け不可能 · 種数 4",
      "note": "2 つの部分に分かれたモデルのパート 2。24 は元の多面体全体の頂点数です。"
    }
  }
];
