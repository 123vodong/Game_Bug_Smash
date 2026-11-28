# Prompt Three.js · Pager (oncall)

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

Cho Pager và đồng minh chạy theo các tuyến riêng. Trên đường W đánh dấu bia rồi Q lao tới bia được Page, E làm bia chạy ra. Ghi lịch sử xuyên qua các bước để R quay từng người về vị trí và HP từ 3 giây trước.

## Idle

### Cảnh thử

Đặt Pager bên bàn với bia đi ngang. Hai nhịp rung máy đi trước vai, chân giữ dấu ban đầu trong hai vòng.

### Hoạt ảnh và các lớp hiệu ứng

Vai rũ, mặt nạ ngủ lệch. Máy nhắn tin rung hai nhịp rồi Pager giật đầu nhẹ, trả về dáng nghỉ. Vòng 2 giây.

1. Hai lần rung máy cách 0,14 giây.
2. Vai giật sau máy 2 frame, mắt mở nhẹ một nhịp.
3. Dây đeo lắc rồi thu về góc gốc.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Cho Pager bước đến bia rồi quật dây. Ở lượt hụt, bia ra khỏi tầm trước frame chạm và không có vạch tín hiệu trên bia.

### Hoạt ảnh và các lớp hiệu ứng

Kéo dây máy nhắn tin để quật ngang, vệt xanh dạng sóng vuông đi sát tay. Bia lóe sát mặt rồi có hai vạch tín hiệu sụp.

1. Cho dây cong trễ cổ tay, vệt sóng có 3 nấc.
2. Frame chạm là nấc sáng nhất.
3. Hai vạch rơi lệch 2 frame và co dọc.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Ping

### Cảnh thử

Đặt một bia thường, một bia Paged và một quái ở hai điểm khác nhau cho các lượt. Pager lao từ A tới đúng mục tiêu, chỉ bia Paged có phản hồi sát thương thêm.

### Hoạt ảnh và các lớp hiệu ứng

Đánh dấu mục tiêu bằng vòng nhỏ, cúi đầu lao tới và đặt dấu chậm ở chân bia. Thử bia có/không có Paged để thấy lớp trắng thêm, thêm một lượt lao tới quái để kiểm tra nhảy trại.

1. Dấu ping trên bia bật trước lúc lao.
2. Vệt dash bẻ ở cuối theo pose dừng.
3. Chỉ bia Paged có thêm lóe trắng, quái nhận cùng nhịp đáp.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Page Everyone

### Cảnh thử

Xếp hai địch cùng tuyến dài và một ngoài lane. Chiếu sóng qua, kiểm tra Paged ở hai bia trúng rồi dùng Q lên một bia để theo dõi dấu được tiêu.

### Hoạt ảnh và các lớp hiệu ứng

Bật máy phát, vẽ lane rồi đẩy một mặt sóng tím chạy qua tất cả bia thẳng hàng. Từng bia nhận dấu Paged cùng frame sóng cắt qua và để vệt làm chậm ở chân.

1. Sóng có mặt đầu hẹp, sau có các sọc giảm dần.
2. Mỗi bia nhận dấu riêng đúng lúc sóng qua.
3. Dấu Paged tách màu khỏi vệt slow.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Postmortem

### Cảnh thử

Đặt bia cạnh Pager nhưng chừa lối chạy. Sau 0,15 giây bia tự quay và chạy ra 0,8 giây, sau đó vẫn đi chậm 1,5 giây. Bia ngoài vòng tiếp tục tuyến cũ.

### Hoạt ảnh và các lớp hiệu ứng

Mở báo cáo, khóa vòng gần trong 0,15 giây rồi bật cảnh báo từ tâm. Bia quay lưng và chạy 0,8 giây, sau đó bước chậm 1,5 giây, để hai pha có dấu sàn riêng.

1. Sau nhịp báo, tạo mũi tên chạy ra khỏi tâm.
2. Bia fear quay trước khi di chuyển, tới slow giảm sải.
3. Vòng vùng biến mất ngay sau hit, chỉ giữ dấu trên bia.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Rollback

### Cảnh thử

Ghi lại vị trí và HP tại t=0 cho Pager và hai đồng minh. Cho cả nhóm di chuyển theo ba tuyến trong 3 giây rồi đổi HP và áp CC. Khi cast, chỉ người trong bán kính 900 px quay lại mốc riêng tại t=0. Người mất máu hồi tới mức cũ, người đang nhiều máu hơn giữ HP, CC được gỡ.

### Hoạt ảnh và các lớp hiệu ứng

Ghim bóng vị trí 3 giây trước cho Pager và các đồng minh trong 900 px. Kéo vệt motion ngược rồi dịch tức thời về bóng. Vòng hồi chỉ sáng khi máu tăng, xóa dấu CC đúng khung đến, đồng minh ngoài biên đứng nguyên.

1. Mỗi đồng minh có mốc riêng phân biệt bằng chiều sọc.
2. Cắt đường vệt tại thời điểm đổi vị trí để tránh nhìn như dash.
3. Hồi bằng chấm chạy đến thanh HP, cleanse bằng mảnh bung ra.
4. Thử một bia HP cao hơn quá khứ để xác nhận không trừ HP.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
