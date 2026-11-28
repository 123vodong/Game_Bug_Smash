# Nguồn asset của Three.js

- `kaykit/` chứa sáu nhóm GLB Rig_Medium từ bản miễn phí KayKit Character Animations 1.1 của Kay Lousberg. Renderer Team Mode dùng các clip tương thích và dùng pose procedural riêng trên rig procedural. [Nguồn chính chủ](https://kaylousberg.itch.io/kaykit-character-animations) · [CC0](../../../../src/three/assets/skill-presentation/kaykit/LICENSE.txt)
- `sparring.glb` dùng mannequin Quaternius UAL 2 Standard. Qua Blender 4.2, giữ bốn clip Idle_FoldArms_Loop, Walk_Carry_Loop, Hit_Knockback và Sword_Regular_A. [Nguồn chính chủ, CC0](https://quaternius.com/packs/universalanimationlibrary2.html)
- `effect-textures/burst.png` và `splash.png` lấy từ Effekseer 1.80.8 Sample/00_Basic/Texture. `shockwave.png` và `mist.png` lần lượt là Shock_wave_ring001.png và smoke_tex.png từ Sample/01_AndrewFM01/Texture của AndrewFM. [Mẫu Effekseer, CC0](https://effekseer.github.io/en/contribute.html) · [Điều khoản dữ liệu mẫu](https://effekseer.github.io/Help_Tool/en/overview.html)
- `quarks/three.quarks.mjs` là bản ESM three.quarks 0.12.1 từ npm. Renderer Team Mode dùng module này để phát hạt bằng các texture Effekseer trên Three.js r160. [Gói npm](https://www.npmjs.com/package/three.quarks/v/0.12.1) · [MIT](../../../../src/three/assets/skill-presentation/quarks/LICENSE)
- `mop.blend` và [mop.glb](../../../../src/three/assets/skill-presentation/mop.glb) được dựng cho Bug Smash bằng Blender 4.2. [Script nguồn](../build-mop.py)

Asset nạp lúc chạy nằm trong [src/three/assets/skill-presentation](../../../../src/three/assets/skill-presentation/). Renderer dùng chúng trong Team Mode 3D và sân tập. Mannequin Quaternius là asset của bản preview cũ.
