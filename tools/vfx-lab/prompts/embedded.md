# Prompt Three.js · Volt (embedded)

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

Cho Volt đi tới ba điểm đặt khác nhau, vật thể Q xuất hiện lần lượt và giữ nguyên đến lúc bị phá hoặc hết hạn. W tăng nhịp bắn trên chính ba trụ đó, E xả nhiệt về 0 trên cùng ba trụ và để vùng vành rỗng, R dùng nhiệt của mỗi trụ để nổ rồi loại chúng khỏi sân. Có lượt làm nóng lại trước R và lượt R khi sân chưa có trụ.

## Idle

### Cảnh thử

Đứng bên bàn mạch tại mốc A, phát hai vòng với kính hướng chéo camera. Tia mỏ hàn rơi xuống, không làm bia phản ứng.

### Hoạt ảnh và các lớp hiệu ứng

Kính bảo hộ bắt điểm sáng di chuyển, tay chấm mỏ hàn vào bảng mạch nhỏ. Hai tia bắn lệch 1 frame mỗi khoảng 2 giây.

1. Mỏ hàn lên xuống hai nhịp nhanh rồi nghỉ.
2. Góc kính bắt hình bầu dục nhỏ, không phát glow quanh cả đầu.
3. Tia rơi xuống 0,12 giây rồi tắt.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Đặt bia ở tầm xa, cho bia chạy ngang qua tia. Đánh dấu điểm va trên bia thay vì một điểm cố định sau lưng nó.

### Hoạt ảnh và các lớp hiệu ứng

Nạp một chấm cyan ở đầu mỏ hàn, vặn cổ tay phóng tia ngắn. Lõi vuốt dài theo hướng bay, rơi hai giọt kim loại nóng khi chạm.

1. Lõi mỏ hàn co ở nhịp lấy đà.
2. Tia bay thuôn 3:1, đuôi hai sợi không song song tuyệt đối.
3. Tung mạt xanh ở mép bia và một chớp trắng giữa.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Deploy Turret

### Cảnh thử

Đặt turret A rồi B và C, cho hai bia di chuyển để thấy trụ đổi sang đối tượng gần nhất. Nâng một trụ lên 100 nhiệt và giữ hai trụ còn lại dưới ngưỡng, chỉ trụ quá nhiệt nổ.

### Hoạt ảnh và các lớp hiệu ứng

Chiếu đế hình lục giác tại điểm đặt, khóa chân rồi dựng nòng. Turret quay tới bia gần nhất, cò nháy khi bắn, vạch nhiệt tăng. Thử tối đa ba trụ trong 20 giây và nổ khi nhiệt chạm 100.

1. Mở chân trụ theo 3 hướng lệch 1 frame.
2. Nòng giật lùi 0,06 giây rồi hồi chậm.
3. Màu nhiệt qua cyan, cam, đỏ và một chớp riêng khi quá nhiệt.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Overclock

### Cảnh thử

Dựng hai turret đã khóa bia và ghi nhịp thường trong 1 giây. Cast W, đếm phát bắn và nhiệt trong 4 giây. So riêng Servo với một trụ thường.

### Hoạt ảnh và các lớp hiệu ứng

Nâng mỏ hàn phát lệnh, tín hiệu tím chạy tới từng trụ. Trong 4 giây tăng gấp đôi nhịp nòng và nhiệt, mỗi mẫu bắn có recoil riêng. Servo thêm lớp lõi trắng để phân biệt tăng sát thương.

1. Lệnh chạy từ Volt tới mỗi trụ theo đường khác nhau.
2. Tách bộ đếm nhiệt khỏi chớp cò, giữ xung trái/phải xen kẽ.
3. Hết 4 giây dừng viền tăng tốc, nhiệt vẫn còn.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Coolant Vent

### Cảnh thử

Cho mỗi turret bắt đầu ở nhiệt khác nhau. Đặt bia tại tâm, một bia ở vành 110–260 px và một ngoài. Cast, nhiệt về 0 và chỉ bia trong vành bị chậm.

### Hoạt ảnh và các lớp hiệu ứng

Hai van mở đối xứng trên mỗi trụ, nhiệt xuống 0 ngay khi khí thoát. Trải một vành hơi 110–260 px với cạnh trong trống hoàn toàn. Cho bia đi qua tâm an toàn rồi bước vào vành để thấy chậm.

1. Gió lạnh cuộn ngang và giữ rỗng vùng trong.
2. Tách sương từ 8 khe, thấp hơn thân bia.
3. Viền ngoài tiêu tán trước phần lõi, không khép vào tâm.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Controlled Burst

### Cảnh thử

Dựng ba trụ với nhiệt 0/50/100 ngay trước lệnh thử. Đặt bia vào hai bán kính nổ khác nhau và một bia ngoài tất cả. So các vụ nổ đồng thời, bỏ trụ khỏi sân sau khi nổ.

### Hoạt ảnh và các lớp hiệu ứng

Nháy tín hiệu đỏ đồng thời trên mọi trụ, một frame trắng tại mỗi nòng. Trụ nóng nổ mạnh hơn trụ mát, dùng cụm khối, dư chấn đất và mảnh nòng bay. Bia gần các trụ bị stun, đường bao các vụ nổ vẫn riêng.

1. Lấy nhiệt 0/50/100 làm ba preset thử.
2. Tạo nổ theo lớp lõi, tia và mảnh trụ có quỹ đạo riêng.
3. Bia stun nhận dấu riêng sau khi lóe xong.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
