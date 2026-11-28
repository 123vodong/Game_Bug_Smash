# Prompt Three.js · Zero (zero)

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

Q tạo bóng trong cảnh. Giữ cùng một bóng khi Zero đi sang mốc khác rồi W đổi chỗ, hoặc bấm E để chém tại cả hai tâm. Dùng một bia trúng E làm đích của R. Giữ vòng đời của bóng qua từng bước và thử sau khi bóng đã hết.

## Idle

### Cảnh thử

Đứng ở rìa đèn, bia đi ngang sau rìa. Giữ chân trụ, viền mũ và dao thay đổi theo góc quay đầu trong hai vòng.

### Hoạt ảnh và các lớp hiệu ứng

Giữ trọng tâm thấp, lưỡi dao quay ngửa khi thở ra rồi biến sau cổ tay. Viền tím trên mũ hiện theo nhịp 1,7 giây, chân đứng yên.

1. Mắt chuyển trước đầu 2 frame.
2. Dao hạ theo hai nhịp vai ngắn và dài.
3. Ở cuối chu kỳ, viền tím chạy sát nếp vải rồi tắt.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Đặt bia sát tay thuận. Cho Zero bước một nhịp vào tầm trước chém và một lượt bia rút lui để kiểm tra cung dao tách khỏi hit.

### Hoạt ảnh và các lớp hiệu ứng

Rút dao sát sườn rồi cắt xiên trong một nhịp ngắn. Cung sắc tím trắng kéo sau mũi dao và tan theo đoạn. Bia co lại đúng frame dao đi qua.

1. Dao lấy nét từ vai đến mũi.
2. Cung trắng dày 2 frame rồi mỏng về đuôi.
3. Bia giật ngược góc dao, 5 mảnh tím cắm hướng ra ngoài.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Fork Process

### Cảnh thử

Đặt Zero tại A, cast Q ở B và cho một bia thử đánh vào bóng. Bóng vẫn tồn tại ở B hết 6 giây. Cho Zero đi sang C trước lượt kế tiếp để thấy bóng độc lập với vị trí người thật.

### Hoạt ảnh và các lớp hiệu ứng

Tại điểm đặt, ghép 14 khối cầu khói trắng và tím xám, nở 80% trong 0,1 giây, lệch 1–2 frame. Tạo viền tối, vòng sát đất và một chớp frame. Co và khoét lỗ noise để lộ bóng tồn tại 6 giây. Bóng không thể bị đánh trúng.

1. Dùng vỏ backface tối lớn hơn khối 4%, khóa dải sáng tối bằng ngưỡng.
2. Chia khói thành 3 cụm có tâm xô lệch, đám lớn nở trước.
3. Trong 0,18–0,42 giây, co từng khối và discard theo noise trong object space.
4. Giữ bóng tối rõ sau khi khói mất, kiểm tra cạnh bóng tại góc nhìn game.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Context Switch

### Cảnh thử

Tạo bóng ở B bằng Q. Cho Zero đi A→C rồi bấm W từ C. Zero đổi sang B, bóng ở C và Zero ẩn 0,9 giây. Thử lượt không còn bóng để thấy không có cặp đổi vị trí.

### Hoạt ảnh và các lớp hiệu ứng

Lấy bóng Q làm điểm thứ hai, đồng thời ép hai silhouette thành nét tím. Đổi vị trí tức thì rồi vẽ hai vệt hướng ngược nhau. Zero ẩn khỏi hình trong 0,9 giây, để lại dấu chân thưa gợi tăng tốc.

1. Hai đầu có viền khác sắc độ để đọc nguồn/đích.
2. Trong 1 frame hoán đổi hai pose, chỉ vệt mờ đi dọc đoạn kết nối.
3. Dấu chân đảo hướng theo Zero thật, dừng ngay lúc hiện lại.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Brute Force

### Cảnh thử

Đặt Zero và bóng ở hai tâm cách nhau đủ để tách vòng. Đặt một bia gần mỗi tâm và một bia ngoài. Hai cung quét cùng nhịp, chỉ bia trúng có Vulnerable.

### Hoạt ảnh và các lớp hiệu ứng

Thu dao 0,1 giây ở Zero và bóng, sau đó quét hai cung đồng nhịp quanh đúng hai tâm. Mỗi vòng có đuôi riêng, giữ đường bao rõ nếu chồng lên nhau. Trúng tướng thì dấu Vulnerable hình vết cắt bám bia 4 giây.

1. Một cung thật sáng, một cung bóng tím, cùng khung chạm.
2. Đặt tia bật ngoài lưỡi và vảy dưới chân.
3. Nếu bia nằm giữa hai tâm vẫn đọc được hai cung và dấu Vulnerable.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Zero-Day

### Cảnh thử

Đặt bia quay mặt về Zero, cast từ A để Zero xuất hiện phía sau bia và bóng ở A. Lượt hai cho đồng minh của bia làm choáng Zero trong cửa sổ 1 giây để kiểm tra khóa và nhát kết thúc bị hủy.

### Hoạt ảnh và các lớp hiệu ứng

Nháy ở vị trí gốc và dựng bóng tại đó. Zero xuất hiện sau bia, giữ dấu áp chế sát chân trong 1 giây. Kết liễu bằng nét dao chéo và một chớp ngắn. Chạy thêm lượt bị ngắt để dấu tan, cú chém không phát.

1. Dùng camera giữ cả gốc và điểm sau lưng bia.
2. Ba đoạn khóa từ từ khép quanh bia trong cửa sổ 1 giây.
3. Cú chém kết thúc rạch viền rồi ép về lõi.
4. Khi bị ngắt cho khóa vỡ ra ngoài và trả pose, không vẽ nhát cuối.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## Bonus · Nhóm bóng trong showcase

Tạo thêm bốn bóng minh họa trong khu sân riêng. Mỗi bóng hiện lệch 2–3 frame, xoay ±12° và cao 90–110% mẫu. Khi hết thời gian, bóng rút thành cụm ba khối rồi khoét lỗ theo noise. Có thể thử một đạo cụ khúc gỗ rơi và nảy hai lần ở lần tan cuối. Lượt Q chuẩn vẫn tạo một bóng không thể bị đánh trúng.
