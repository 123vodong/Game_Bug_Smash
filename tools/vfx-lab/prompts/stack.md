# Prompt Three.js · Stack (stack)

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

Cho Stack đi vào hành lang rồi Q kéo bia vào tầm đánh thường. Đặt E hai lượt để tạo cặp cổng, giữ chúng trên sân khi bấm W. Cho hai phe thử qua trước và sau đổi quyền. Đặt bia gần vị trí Q kéo tới để có lượt tiếp nối R.

## Idle

### Cảnh thử

Đặt Stack đứng ở đầu hành lang, bia đi ngang ngoài tầm. Giữ thân quay về bia nhưng chân không rời dấu chân trong hai vòng.

### Hoạt ảnh và các lớp hiệu ứng

Dồn trọng lượng sang chân trụ, vai áo giáp hạ theo nhịp thở 2 giây. Trống dữ liệu nghiêng một chút theo khuỷu, mũ bảo hộ nảy trễ hai frame.

1. Nén chân trước 3 cm trong nhịp hít.
2. Giữ trống hơi nghiêng vào thân.
3. Một thanh dữ liệu chạy quanh hông mỗi hai chu kỳ.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Đặt bia sát tầm cận chiến, cho Stack bước vào tầm rồi đánh. Bia lùi ra ngoài ở lượt hụt, không phát phản hồi trúng.

### Hoạt ảnh và các lớp hiệu ứng

Nhấc trống sát vai trong 0,16 giây. Đập ngang tầm thấp bằng thân xoay. Bật hai mạt đồng hình chữ nhật khi chạm, gót chân trụ xoay rồi trở về vị trí.

1. Phân pose đưa trống lên, kéo chéo, tiếp đất.
2. Tua cung đồng ngắn dọc mép trống.
3. Hai mảnh lớn văng ngoài và 4 điểm nhỏ rơi xuống.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · SQL Hook

### Cảnh thử

Đặt Stack tại A và hai bia cùng đường B,C trong tầm Q. Chờ móc chạm B rồi kéo chính B tới sát A, giữ C tại chỗ. Lượt hụt cho B bước ngang và C đứng ngoài đường móc.

### Hoạt ảnh và các lớp hiệu ứng

Quay vai và kéo xích căng. Móc kim loại có lõi vàng bay thẳng, mắt xích xuất hiện sau đầu móc. Khi móc trúng bia đầu tiên, khóa dây vào bia, kéo bia thẳng về Stack và lóe vòng nhỏ tại điểm dừng. Thử cả hụt để xích tự thu.

1. Cho 6 mắt xích đầu mở tuần tự theo chiều dài.
2. Đầu móc nghiêng theo hướng bay.
3. Khi căng, dây hết võng trong 0,05 giây, bia chúi đầu về Stack.
4. Khi hụt thu từ đầu móc và tắt lóe.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Access Control

### Cảnh thử

Dựng cặp cổng có sẵn. Cho bia xanh và đỏ tiếp cận cùng đầu vào trước và sau khi bấm W. So lượt mở cho tất cả và lượt chỉ đồng minh. Thấy khiên trên Stack và địch dừng phía cửa vào trong lượt bị chặn.

### Hoạt ảnh và các lớp hiệu ứng

Gập tay che thân, dựng khiên đa giác ngay lúc chuyển. Thử lần lượt cổng mở với hai ngoặc xanh và chỉ đồng minh với khóa vàng khép chặt. Phản hồi truy cập đặt ngay cửa cổng, không dùng hiệu ứng trúng lên kẻ địch.

1. Khiên bung từ ngực qua 3 tấm lục giác.
2. Mép khóa trượt sang cạnh trước ổ.
3. Thử địch và đồng minh cùng chạm cổng để đọc hai trạng thái.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Portal Pair

### Cảnh thử

Đặt A, chờ 0,5 giây rồi đặt B. Chạy đồng minh và địch qua A với từng chế độ W. Vật thể phải biến mất ở A và xuất hiện ở B, tránh bật lại ngay. Thử thêm lượt chỉ đặt A và lượt cặp cổng hết hạn.

### Hoạt ảnh và các lớp hiệu ứng

Dập cọc A và giữ trạng thái chờ. Trong 6 giây đặt B để nối hai vòng, các phân đoạn chạy cùng nhịp. Bia bước vào bị cắt theo mặt cửa rồi hiện ở đầu kia, giữ cặp cổng 9 giây.

1. A có lõi xoay chậm, B làm hai lõi đồng bộ.
2. Đặt vòng đích trên sàn trong 3 frame trước khi bia đến.
3. Thu hình bia theo chiều cao rồi mở lại ở đầu kia.
4. Gập hai cổng cùng frame khi hết.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Database Lock

### Cảnh thử

Đặt hai bia trong bán kính, một bia ngoài. Kéo hai bia trong về tâm và hất chúng trong 0,9 giây. Giữ bia ngoài ở nguyên tọa độ, cho thấy vị trí chạm đất của từng bia.

### Hoạt ảnh và các lớp hiệu ứng

Kéo hai tay vào bụng, vẽ vòng khóa dưới chân. Các thẻ bảng trượt hướng tâm và bia bị kéo vào theo. Chốt khóa đập xuống, bia bật lên 0,9 giây, các thẻ rơi chậm hơn bia.

1. Nền tạo vòng chia 8 ô với gờ hướng tâm.
2. Đẩy các thẻ trên ba bán kính khác nhau.
3. Đỉnh nhấc bia tránh vượt vùng nhìn.
4. Kết bằng khóa đóng và mảnh đồng rơi dọc.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
