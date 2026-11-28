# Prompt Three.js · Patch (dev)

Dựng sân thử Three.js với camera chéo trên cao, sàn lưới và bia địch. Thêm đồng minh hoặc vật cản khi kịch bản cần. Dùng tỉ lệ và palette trong dữ liệu game. Nút Idle, Đánh thường và Q/W/E/R lặp động tác đang chọn. Nếu có biến thể thì phát lần lượt, ghi trạng thái dưới sân.

Tách công tắc pose, telegraph, lõi, vệt/tia/giọt, sóng và phản hồi trúng. Cho chỉnh tốc độ 0,25–2×, mật độ và cỡ VFX. Giữ dấu báo theo phạm vi thật và căn chớp trúng vào khung tác động. Các mốc tạo dáng và số mảnh dưới đây là thông số mỹ thuật cho lab.

## Cách dựng và xem thử

- Mỗi lượt có ba pha Chuẩn bị → Cast → Kết quả. Tự chạy pha chuẩn bị khi chọn động tác. Dừng hoặc tua được ở bất cứ pha nào. Lặp lại thì trả vị trí, hướng mặt, HP, trạng thái, tài nguyên, vật thể và lịch sử di chuyển về đúng preset.
- Dùng ít nhất một đối tượng thật trong cảnh khi chiêu tác động lên đối tượng, chẳng hạn bia địch, đồng minh, cổng, trụ hoặc vật cản. Tạo track riêng cho vị trí, pose, HP và trạng thái của từng đối tượng. Dấu va chạm và VFX bám theo đối tượng đang di chuyển.
- Hiện mốc A/B/C và loại đối tượng khi cần kiểm tra không gian. Dùng timeline ghi frame cast, chạm, dịch chuyển và hết trạng thái. Với teleport hoặc rewind, kiểm vị trí trước và sau trên hai frame liền nhau.
- Đối chiếu vị trí và điều kiện bằng dữ liệu hoặc luật game. Tắt từng lớp mỹ thuật để kiểm hành vi, rồi bật lại để căn hiệu ứng vào đúng sự kiện. Nếu chiêu có điều kiện, chạy cả lượt thỏa và lượt không thỏa.

- Dựng hình lõi, pose và điểm tác động của một lượt trước. Sau đó mới thêm vệt, lớp phụ và biến thể. Dùng cùng một timeline tính bằng giây để scrub chính xác ở mọi tốc độ phát.
- Mỗi bước đánh số dưới đây có một công tắc riêng. Tắt lớp nào thì ẩn lớp đó, đồng hồ chiêu vẫn chạy và các lớp khác vẫn đồng bộ.
- Cho chỉnh hướng camera, tốc độ phát, dừng hình và từng bước 1/60 giây. Giữ camera một góc khi so hai biến thể. Phát lại từ cùng seed khi đổi thông số.
- Mốc cảnh báo, va chạm, CC và phạm vi lấy từ kit. Nếu một thông số được chỉnh chỉ để xem VFX thì vẫn vẽ đường bao gameplay gốc để so sánh.

## Chuỗi di chuyển và phối hợp chiêu

Cho Patch vừa di chuyển vừa đổi W qua Main, Hotfix, Feature. Trong mỗi lượt nối W với Q, E hoặc R tương ứng, rồi cho thấy thay đổi vật thể, vị trí hoặc buff trước khi đổi tiếp. Nếu E Main có recast, bắt đầu lần hai tại điểm đáp lần một.

## Idle

### Cảnh thử

Đứng tại A, xem lần lượt Main, Hotfix và Feature. Cho tay gõ trong mỗi vòng và đối chiếu LED theo thế trên cùng một model.

### Hoạt ảnh và các lớp hiệu ứng

Laptop khép một nửa, gõ nhẹ hai ngón theo nhịp thở 1,7 giây. LED xanh Main, đỏ Hotfix, lục Feature nằm cùng vị trí để dễ so ba thế.

1. Tay gõ ba phím theo thứ tự 1–2–nghỉ.
2. Bản lề dập nhẹ khi Patch chuyển trọng tâm.
3. Đổi màu LED qua ba thế trong cùng một chu kỳ xem.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Bước vào tầm bia bằng một nhịp chân, đánh bằng cạnh laptop. Lượt hai cho bia tránh đúng lúc đóng nắp để tách follow-through khỏi hit.

### Hoạt ảnh và các lớp hiệu ứng

Gấp laptop như khiên rồi quật cạnh bàn phím. Mảnh phím chạy theo cạnh va chạm, thân lùi lại một nhịp. Đổi màu LED khi xem ba thế, giữ khung chạm.

1. Góc laptop xoay theo hông chứ không xuyên thân.
2. Cho ba nút phím sáng theo hướng cắt.
3. Sau hit lớp bụi pixel rơi rồi co về laptop.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Refactor / Hotfix / Feature Creep

### Cảnh thử

Main: đặt bia ở nhiều góc trong và ngoài cung 200°, Patch thiếu HP để thấy hồi theo hit. Hotfix: đặt hai bia dọc tuyến lướt. Feature: cho bia đi vào rồi ra vùng quanh Patch trong 2,5 giây.

### Hoạt ảnh và các lớp hiệu ứng

Main: vặn hông rồi kéo cung bàn phím 200° trái sang phải trong 0,26 giây. Hit nối lại bằng giọt hồi. Hotfix: ép thấp rồi lướt xuyên bia bằng một đường đỏ hẹp. Feature: nện máy, từng nhánh lục lan quanh thân và đập nhịp trong 2,5 giây.

1. Main: chia cung 5 đoạn kế tiếp, sau va bật mảnh phím.
2. Hotfix: thân mỏng trong 3 frame, vệt đỏ kéo theo điểm dash.
3. Feature: chân ghim, vùng lục tăng bán kính rồi nhịp từng lớp.
4. Thử cả ba ở cùng góc để biên không bị lẫn.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · git checkout

### Cảnh thử

Bắt đầu Main và bấm W theo ba lượt. Giữ điểm đứng và bia giống nhau để so đổi branch. Sau mỗi lượt dùng Q hoặc E để xác nhận đã chuyển bộ chiêu.

### Hoạt ảnh và các lớp hiệu ứng

Xoay laptop để lộ ba thẻ cạnh nhau, trượt thẻ sang đúng vị trí theo Main → Hotfix → Feature. LED đổi đúng nhịp chốt, thẻ cũ vỡ thành pixel ngắn, không gây phản ứng trúng trên bia.

1. Mỗi thẻ có đường nhánh riêng, tách bằng khe tối.
2. Đổi thẻ giữa động tác bật bản lề, mỗi thẻ cũ chìm vào màn hình.
3. Lặp một vòng đủ ba branch rồi mới trở lại Main.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Branch / Cherry-pick / Scope Creep

### Cảnh thử

Main: lướt A→B qua bia, recast trong 3 giây theo hướng khác từ B→C. Hotfix: blink A→B không chạy qua các điểm giữa. Feature: giữ Patch tại A, đặt vùng ở B để kéo bia sau 0,5 giây.

### Hoạt ảnh và các lớp hiệu ứng

Main: lướt để lại đường nhánh, chạy lượt E thứ hai trong 3 giây để tạo ngã rẽ. Hotfix: xóa model thành khối đỏ ở nguồn, dựng tức thời tại điểm cách 450 px. Feature: vẽ biên tròn, sau 0,5 giây kéo bia vào tâm bằng các móc lục, không làm Patch dịch chuyển.

1. Main: đợt hai dùng nhánh tách góc, chỉ thêm vệt nếu bấm lại.
2. Hotfix: giữ hai cụm hạt cùng hệ trục, không nối bằng chuyển động nhân vật.
3. Feature: vòng báo đứng tại đích, co các móc đều vào tâm sau 0,5 giây.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Merge Conflict / Force Push / Release

### Cảnh thử

Main: bia đứng trong tầm và Patch thiếu HP để thấy stun và hồi. Hotfix: lặp cùng bia với hai mức HP. Feature: đặt hai đồng minh thiếu HP trong vùng và một ngoài, cho họ tấn công sau buff để đọc tăng AD.

### Hoạt ảnh và các lớp hiệu ứng

Main: kẹp bia bằng hai khối diff trong 1,5 giây, cho Patch một luồng hồi. Hotfix: một xung đỏ đẩy mạnh về bia, tăng độ gắt theo HP đã mất. Feature: mở vòng phát hành, tỏa ba dải hồi/khiên/buff tới đồng minh và giữ dấu AD 5 giây.

1. Main: dựng hai vách diff từ trái phải, bia bị kẹp ở giữa.
2. Hotfix: lõi đỏ tăng theo HP thiếu nhưng không đổi đường báo.
3. Feature: hồi bằng hạt xanh, khiên màng trong, AD bằng vạch vàng trên tay.
4. Chạy lần lượt bia địch và đồng minh theo đúng từng nhánh.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
