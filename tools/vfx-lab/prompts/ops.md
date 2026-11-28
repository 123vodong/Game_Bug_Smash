# Prompt Three.js · Ops (ops)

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

Cho Ops và đồng minh chạy theo hai đường, W nối họ trong lúc chạy, E đổi chỗ trên cùng một cặp nhân vật. R thử cứu đồng minh đã đứng vào khu nguy hiểm sau lần đổi chỗ. Giữ HP và trạng thái qua các bước.

## Idle

### Cảnh thử

Đứng cạnh tủ thiết bị, bia di chuyển ngang sàn. Đèn lia qua bia rồi quay lại, chân giữ dấu sàn.

### Hoạt ảnh và các lớp hiệu ứng

Khụy thấp như đang soi tủ máy, đèn trán lia một cung nhỏ. Tay xoay cờ lê nửa vòng và trả về hông sau khoảng 1,8 giây.

1. Chân giữ chắc khi đèn nghiêng 12°.
2. Khuỷu gập, cổ tay xoay trước khi cờ lê theo.
3. Tắt chùm sáng ở nhịp nghỉ.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Bia chạy từ phải sang trái qua đường đai ốc. So một lượt trúng với một lượt bia bước qua trước khi ném.

### Hoạt ảnh và các lớp hiệu ứng

Vặn cờ lê theo nhịp ba bước gài, vặn, nhả. Một đai ốc vàng quay trên đường bay. Tới bia thì cho hai mảnh lục giác văng sang hai bên.

1. Đai ốc xoay một vòng trong đường bay.
2. Mép sáng lam vàng luân phiên theo mặt.
3. Va chạm tung 4 hạt cong màu đồng.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Health Check

### Cảnh thử

Ops bắt đầu thiếu HP. Đặt hai địch trong vùng và một ngoài. Khi scan đi qua, bia trong chậm và từng dòng hồi chạy về Ops. Lượt trống không có dòng hồi.

### Hoạt ảnh và các lớp hiệu ứng

Hạ cờ lê như đặt máy quét, vẽ biên vùng dưới chân bia. Thanh sáng chạy qua khu vực và bia bị đánh dấu chậm. Từ mỗi tướng trúng chuyển một nhịp sáng xanh về Ops để đọc lượng hồi theo số bia.

1. Quét một vòng mở từ biên trong ra biên ngoài.
2. Đèn trên bia xanh sang cam khi quét qua.
3. Tia hồi tách theo từng bia, thân Ops chỉ sáng khi tia đến.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Hotfix Tether

### Cảnh thử

Đồng minh và Ops cùng thiếu HP, đồng minh đi ra xa trong lúc dây nối. Ghi xung hồi mỗi 0,5 giây và tốc độ Ops giảm. Lượt hai nhấn W ngắt giữa hai nhịp để xác nhận xung tiếp theo không xuất hiện.

### Hoạt ảnh và các lớp hiệu ứng

Móc một đầu dây vào Ops và đầu kia vào đồng minh. Mỗi 0,5 giây một viên xanh chạy theo dây trong 5 giây, viên nhỏ quay về Ops. Cho Ops bước nặng hơn và thử nhấn lại để ngắt dây giữa nhịp.

1. Dây là spline hơi võng theo khoảng cách.
2. Hạt hồi đi trên spline với đầu sáng 2 tông.
3. Khi ngắt thu dây từ giữa, hai đầu co về tay, bỏ nhịp tiếp theo.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Hot Swap

### Cảnh thử

Đặt Ops tại A, đồng minh gần điểm ngắm tại B và đồng minh khác xa hơn tại C. Cast, kiểm tra Ops ở B, đồng minh ở A và C giữ nguyên. Cho A và B chạy tiếp để thấy hai khiên và vệt tăng tốc.

### Hoạt ảnh và các lớp hiệu ứng

Hai đồng minh có vòng đánh dấu riêng trước khi đổi. Một khung sáng giữ lại ở mỗi vị trí trong lúc hai model đổi tức thì. Khiên mọc đồng thời ở cả hai đầu, vệt chạy xanh duy trì trong cửa sổ 2,5 giây.

1. Chốt hai điểm bằng vòng khác màu.
2. Hai đường đối hướng chỉ chạy sau khi đổi pose.
3. Cho khiên mở lên như cửa chớp, trễ 2 frame sau blink.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Blue-Green Deploy

### Cảnh thử

Đặt hai đồng minh thiếu HP. Sau khi triển khai, cho một người nhận đòn chí tử trong 3 giây, hồi tại chỗ và thử đòn chí tử thứ hai sau khi hết không thể chọn. Người kia thử nhận đòn chí tử sau thời hạn.

### Hoạt ảnh và các lớp hiệu ứng

Cờ lê hướng lên, vòng xanh lam co lại rồi vòng xanh lục bung trên từng đồng minh. Lá chắn và hồi lên theo hai nhịp. Trong 3 giây thử một đòn chí tử, model rã thành khối rồi dựng lại ở 30% HP, viền trắng đánh dấu 1 giây không thể bị chọn và kiểm tra mỗi người chỉ cứu một lần.

1. Xung gửi tách từng đồng minh 1 frame.
2. Failover có vòng đếm còn lại nằm thấp.
3. Tại chí tử dựng từ chân lên theo 3 tầng, sáng thanh HP cùng frame.
4. Thử đòn thứ hai trên cùng bia để thấy không reboot lại.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
