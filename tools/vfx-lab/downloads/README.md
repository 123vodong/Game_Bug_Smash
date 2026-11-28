# Asset tải về cho VFX Lab

Thư mục này giữ bản tải và công cụ portable trên máy. Git bỏ qua các tệp tải và thư mục giải nén.

| Tệp / thư mục | Nguồn và giấy phép | Dùng cho |
| --- | --- | --- |
| `KayKit_Character_Animations_1.1/` | [Kay Lousberg, CC0](https://kaylousberg.itch.io/kaykit-character-animations). ZIP đối chiếu SHA-256 với [manifest của bản lưu](https://github.com/MightyBubble/Ludots-Assets/blob/main/manifest.animations.json). | Các GLB trong `Animations/gltf/Rig_Medium/`, gồm nhóm chuyển động, cận chiến, tầm xa và dùng công cụ. |
| `Quaternius-Universal-Animation-Library-2-Standard/` | [Quaternius, CC0](https://quaternius.com/packs/universalanimationlibrary2.html). ZIP đối chiếu SHA-256 với [manifest của bản lưu](https://github.com/MightyBubble/Ludots-Assets/blob/main/manifest.animations.json). | Bộ clip bổ sung cho rig humanoid. |
| `Effekseer1.80.8Win/` | [Release chính chủ](https://github.com/effekseer/Effekseer/releases/tag/1808). ZIP đối chiếu SHA-256 từ release. [Asset mẫu CC0 và tài liệu giấy phép](https://effekseer.github.io/Help_Tool/en/overview.html). | Chạy `Tool/Effekseer.exe`, mở project trong `Sample/` để xem các lớp VFX. |
| `EffekseerForWebGL1.80.8/` | [Release chính chủ](https://github.com/effekseer/Effekseer/releases/tag/1808). ZIP đối chiếu SHA-256 do GitHub công bố. | Runtime WebGL để thử chạy asset Effekseer trong trình duyệt. |
| `blender-4.5.9-windows-x64/` | [Bản portable chính chủ](https://download.blender.org/release/Blender4.5/). ZIP đối chiếu SHA-256 của Blender. | Chạy `blender.exe` để chỉnh rig, animation và xuất GLB. |
| `three.quarks-0.12.1/` | [Gói npm, MIT](https://www.npmjs.com/package/three.quarks/v/0.12.1). Tarball đối chiếu checksum npm. | Module ESM đã giải nén trong `dist/`. Phiên bản này chấp nhận Three.js r157 trở lên, phù hợp với r160 của lab. |

Clip ứng viên cho Mop gồm `Idle_A`, `Walking_A`, `Melee_2H_Attack_Slice` và `Work_A`/ `Work_B` để thử pose cầm chổi. Module Quarks và nhóm clip đi bộ đã mở thử bằng Chrome với Three.js r160.

Trong mẫu Effekseer, `MagicWater.efkproj`, `actionLines_shockwave.efkproj` và `Simple_Ring_Shape1.efkefc` là các điểm bắt đầu để xem nước, vòng gió và vòng va chạm.
