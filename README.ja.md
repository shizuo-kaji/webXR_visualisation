# Polyhedra XR

[English](README.md) | **日本語**

一定のガウス曲率をもつ多面体を、ブラウザーと VR ヘッドセットで観察する 3D ビュワーです。モデルを選び、回転・拡大・表示切替を使って、面の重なりや立体の構造を調べられます。

**[ビュワーを開く — GitHub Pages](https://shizuo-kaji.github.io/webXR_visualisation/)**

[ソースコード](https://github.com/shizuo-kaji/webXR_visualisation) · [モデル・研究の関連リポジトリ](https://github.com/SotoHisakawa/Polyhedra-of-Constant-Gaussian-Curvature)

![PC での観察画面](docs/viewer-ja.jpg)

## 主な機能

- 11 個の GLB モデルを検索し、向き付け可能／不可能で絞り込み
- マウス・タッチで回転、ズーム、平行移動
- 面・ワイヤー・透過の 3 つの描画モードと、稜線の表示切替
- 4 色のカラープリセット、グリッド、自動回転、大きさの調整
- 斜め・正面・上からの視点と、位置・大きさ・視点のリセット
- WebXR による立体視、コントローラーによるモデル操作、VR 内の操作パネル
- 元データの単位に依存しない自動センタリングと大きさの正規化
- 自分の GLB ファイルの読み込みと、収録モデルへのリンク共有

## 言語

初回表示は英語です。画面右上の言語メニューで **日本語** に切り替えられます。選択した言語はこのブラウザーに保存され、再読み込み後も引き継がれます。モデル名・説明、操作ガイド、エラー表示、VR 内の操作パネルも切り替わります。観察中のモデルや視点は維持されます。

## 使い方

### PC・スマートフォン

公開ページを開いてモデルを選択します。VR 機器がなくても 3D 表示を利用できます。

| 操作 | マウス | タッチ |
| --- | --- | --- |
| 回転 | 左ボタンでドラッグ | 1 本指でドラッグ |
| ズーム | ホイール | 2 本指でピンチ |
| 平行移動 | 右ボタンでドラッグ | 2 本指でドラッグ |

モデルが画面外に出た場合や大きさを戻したい場合は、リセットを使ってください。

画面下部で「面」「ワイヤー」「透過」を切り替えられます。「透過」は一定の透明度で内側を観察するモードです。色はミント・アンバー・ラベンダー・ホワイトから選べます。「大きさ」はモデル自体を 0.25～3 倍に変更し、ホイールやピンチは視点の距離を変更します。

3D 画面をクリックするか Tab キーでフォーカスすると、次のキー操作も使えます。

| キー | 操作 |
| --- | --- |
| ← / → | 前／次のモデル |
| R | 位置・大きさ・視点をリセット |
| Space | 自動回転を切替 |

右上のリンクボタンで、選択中の収録モデルへの URL をコピーできます。共有されるのはモデルの選択で、視点や表示設定は含まれません。小さい画面では左上のメニューボタンからモデル一覧を開きます。

### 自分の GLB を開く

「自分の GLB を開く」からファイルを選ぶか、ページへドラッグ＆ドロップします。読み込むファイルは **50 MB 以下の自己完結した `.glb`** を使用してください。ファイル自体はサーバーへアップロードされません。

外部ファイルへの参照を含む GLB や、Draco・Meshopt などの追加デコーダーを必要とする圧縮モデルは対象外です。観察用の色と材質に置き換えて表示します。ローカルファイルは共有リンクに含まれず、ページを再読み込みすると再度選択が必要です。

### VR

WebXR の `immersive-vr` に対応するブラウザーとヘッドセットで公開ページを開き、VR 開始ボタンを押します。接続状態とブラウザーの対応状況に応じて、開始ボタンの案内が変わります。

| 操作 | コントローラー |
| --- | --- |
| パネルのボタンを選択 | レーザーで指してトリガー |
| モデルをつかんで移動・回転 | モデルを指すか近づけてグリップを保持 |
| 両手で大きさ・向きを変更 | 両方のグリップでつかみ、手の間隔・向きを変更 |
| 前／次のモデル | 左スティックを左右に倒す |
| モデルの回転／拡大縮小 | 右スティックを左右／上下に倒す |
| モデルの切替・リセット | VR 内のパネル |
| 面／ワイヤー／透過の切替 | VR 内の「表示」（Display）ボタン |
| 自動回転・稜線の切替 | VR 内の「自動回転」／「稜線」（Auto-rotate / Edges）ボタン |
| VR を終了 | VR 内の「VR を終了」（Exit VR）ボタン、またはヘッドセットの終了操作 |

VR は、モデルを目の前で観察するための構成です。実空間の移動を前提とせず、座った姿勢でも操作できます。手指トラッキングには対応していません。両手操作やスティックによる拡大縮小も 0.25～3 倍の範囲です。

WebXR は HTTPS または信頼されるローカル環境が必要です。PC の `localhost` で動く場合も、ヘッドセットから PC の LAN 内 HTTP アドレスにアクセスすると VR を開始できないことがあります。ヘッドセットでの確認には GitHub Pages の HTTPS 公開先を利用してください。[WebXR の対応状況と要件（MDN）](https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API)

## 収録モデル

`constant_curvature_polyhedra/` の GLB を読み込みます。

| 分類 | モデル | ファイル数 |
| --- | --- | ---: |
| 向き付け可能 | 平坦トーラス、種数 1・2・3・6 | 5 |
| 向き付け不可能 | 実射影平面、クラインの壺の部分モデル、種数 3・4 の各 2 パート | 6 |

種数と頂点数は元の多面体の情報です。三角形分割や厚み付けを含む GLB メッシュの頂点数とは一致しない場合があります。分割モデルはパートごとに表示し、組み立ては行いません。`flat_torus.glb` と `Orientable_g1_v9.glb` は元データの尺度が異なる同形のモデルで、ビュワーでは大きさを揃えて表示します。

## ローカルで実行

ビルドなしで静的ファイルを配信できます。Python 3 がある場合は、リポジトリのルートで次を実行します。

```bash
python3 -m http.server 8000
```

[http://localhost:8000](http://localhost:8000) を開いてください。ES Modules とモデルの読み込みに HTTP が必要なため、`index.html` を `file://` で直接開く方法は使えません。

Node.js と Python 3 がある環境では `npm start` でも起動できます。このコマンドはローカル PC 向けに `127.0.0.1:8000` で配信します。

### 開発

Three.js 0.180.0 は `vendor/three/` に同梱しており、通常の閲覧に npm や外部 CDN は不要です。依存ライブラリーの管理やテストには Node.js を使用します。

```bash
npm ci
npm test
```

テストは収録モデルの読み込み・正規化、描画モード、VR のつかみ操作・スケール制限・セッション終了時の解放などを確認します。コントローラーのイベントと姿勢は模擬入力で検証するため、ヘッドセット実機での描画や操作感は別途確認してください。

配信用 Three.js ファイルは `npm run vendor`（`node scripts/vendor.mjs`）で再生成できます。このスクリプトは 0.180.0 を明示的に検査します。バージョンを上げる場合は、コピー対象とモジュール間の依存関係を確認したうえで、`package.json`・ロックファイル・スクリプトのバージョン検査・`vendor/three/` をまとめて更新してください。

### 構成

```text
index.html                      ページと UI
styles.css                      デスクトップ・モバイルのスタイル
src/                            ビュワー、VR 操作、モデル一覧
vendor/three/                   配信用 Three.js と関連モジュール
scripts/vendor.mjs              Three.js の配信用ファイル生成
tests/                          モデル処理と VR 操作のテスト
constant_curvature_polyhedra/    収録 GLB モデル
stl2glb/                        STL → GLB 変換ツール
```

モデルを追加するには、GLB ファイルを置き、`src/catalog.js` の `MODELS` に項目を追加します。STL からの変換方法は [stl2glb/README.md](stl2glb/README.md) を参照してください。

## GitHub Pages への公開

GitHub の **Settings → Pages → Build and deployment** で **Deploy from a branch** を選び、公開するブランチと **`/ (root)`** を指定します。`index.html`、`styles.css`、`src/`、`vendor/`、モデルを含めて公開してください。npm のビルド処理は不要です。パスは相対指定のため、このリポジトリのようなプロジェクトサイトのサブディレクトリでも動作します。[GitHub Pages の公開元設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

公開先: **[https://shizuo-kaji.github.io/webXR_visualisation/](https://shizuo-kaji.github.io/webXR_visualisation/)**

## 関連研究・モデルの出典

本ビュワーの多面体モデルに関する構成・研究背景は、次のリポジトリを参照してください。

**[SotoHisakawa / Polyhedra-of-Constant-Gaussian-Curvature](https://github.com/SotoHisakawa/Polyhedra-of-Constant-Gaussian-Curvature)**

- Soto Hisakawa, Shizuo Kaji, Ryo Kawai, *Polyhedra of Constant Gaussian Curvature* (2025).
- [論文: arXiv:2512.19106](https://arxiv.org/abs/2512.19106)

研究成果やモデルを利用する際は、上記の論文を引用してください。モデルの利用・再配布条件については、出典リポジトリの案内に従って著者へお問い合わせください。Three.js のライセンスは同梱の [vendor/three/LICENSE](vendor/three/LICENSE) を参照してください。

```bibtex
@article{hisakawa2025polyhedra,
  title={Polyhedra of Constant Gaussian Curvature},
  author={Hisakawa, Soto and Kaji, Shizuo and Kawai, Ryo},
  journal={arXiv preprint arXiv:2512.19106},
  url={https://arxiv.org/abs/2512.19106},
  year={2025}
}
```
