# Prompt Three.js · Brick (guard)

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

Cho Brick đặt E chắn lối, sau đó đi ra hướng có thể Q đẩy bia vào rào. Lặp với tường và với tuyến trống. Dùng W kéo hướng đánh của bia về Brick rồi thử R gạt bia khỏi điểm hiện tại.

## Idle

### Cảnh thử

Đặt Brick cạnh góc tường, bia đi ngang. Đèn lia từ sàn lên theo góc, dấu gót giữ nguyên khi đổi trọng tâm.

### Hoạt ảnh và các lớp hiệu ứng

Dáng vuông, chân rộng, đèn pin rà hai điểm trên sàn. Khi đổi trọng tâm, cầu vai đi trước thân nhẹ. Vòng chậm khoảng 2 giây.

1. Hông đứng vững, đèn đi trước mắt nửa nhịp.
2. Nghiêng thân trái phải 5°.
3. Chùm đèn tắt ngắn khi tay về hông.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Bước tới bia sát cửa, đánh và quay về tư thế gác. Cho bia ở ngoài tầm trong lượt sau để kiểm tra không có phản ứng.

### Hoạt ảnh và các lớp hiệu ứng

Kéo khuỷu sát bụng rồi giáng đầu đèn pin xuống thấp. Lóe vàng hẹp tại điểm chạm, mạt kim loại rơi theo trọng lực. Tựa vai lại sau đòn.

1. Lấy đà 0,18 giây rồi đập trong 4 frame.
2. Vệt lưỡi là một tam giác dày gần đầu đèn.
3. Chớp mạt vàng ngay khi tay ngừng gia tốc.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Shoulder Bash

### Cảnh thử

Dựng một bia trước tường và một bia trên đường trống cho hai lượt riêng. So nhả ngay với tích đủ 1,1 giây. Bia chạm tường nhận stun, bia đường trống chỉ bị đẩy.

### Hoạt ảnh và các lớp hiệu ứng

Gồng vai thấp, phễu lực gom quanh vai khi giữ tối đa 1,1 giây. Cho lượt nhả nhanh và tích đủ, khác độ dài vệt và quãng đẩy. Bia trượt theo vai và chỉ hiện sao stun nếu chạm tường.

1. Tải đầy hiện ba vạch trên mặt giáp.
2. Vệt trước vai dày, đuôi lui sát đất.
3. Bia tường nảy lại một nhịp, bia đường trống trượt tiếp.
4. Hạ bụi theo trọng lực 0,3 giây.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Clipboard of Rules

### Cảnh thử

Đặt một địch trong 300 px và một ngoài. Cast W, cho một phép chạm vào Brick khi Spell Shield còn. Sau 0,2 giây chỉ bia trong quay về Brick để đánh trong thời gian taunt.

### Hoạt ảnh và các lớp hiệu ứng

Dựng clipboard chắn trước ngực, khiên hiện ngay với viền phản đòn phép kéo 2 giây. Sau 0,2 giây quét vòng 300 px, bia quay về Brick và bị taunt 1 giây. Vạch chuyển sang màu vàng dưới chân bia.

1. Khiên có lớp vàng đặc và một viền phép bên ngoài.
2. Vòng taunt mỏng dừng ở 300 px.
3. Bia quay trước rồi mới bước vào, không kéo dịch tức thời.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Barricade

### Cảnh thử

Đặt rào chặn hành lang, cho cả hai phe đi vào rồi dừng hai mặt. Thử phá một rào và theo dõi lối mở sớm, hoặc chờ đủ 6 giây để mở tự nhiên.

### Hoạt ảnh và các lớp hiệu ứng

Rút rào gấp từ tay, đặt chân trụ trước rồi bung thanh dọc. Tối đa hai rào, giữ vật cản 6 giây hoặc vỡ thành thanh khi bị phá. Thử bia dừng ở đúng mép thay vì xuyên rào.

1. Chân rào đặt trước, các nan dựng lệch 1–2 frame.
2. Đóng nắp ngang bằng một tia lóe.
3. Khi bị phá rơi 4 nan và giữ góc va đập khác nhau.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Building Lockdown

### Cảnh thử

Đặt một bia giữa Brick và tường, một bia giữa Brick và rào, một ở hướng trống. Cast, ba bia bị đẩy theo ba hướng và chỉ hai bia chạm vật cản bị stun.

### Hoạt ảnh và các lớp hiệu ứng

Đập đèn xuống, các vạch cảnh báo vàng đen quét quanh sàn. Xung đẩy bia từ tâm ra ngoài rồi phát chớp thứ hai nếu đụng tường hoặc rào. Bụi rơi xuống thấp để giữ hình vật cản rõ.

1. Kẻ mép vùng trước, xung gạt sát sàn theo hướng đẩy.
2. Cho tia tại va chạm tường khác màu tia lúc cast.
3. So một bia dội tường và một bia ngoài khoảng dội.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
