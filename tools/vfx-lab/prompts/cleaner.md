# Prompt Three.js · Mop (cleaner)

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

Cho Mop vừa đi vừa đánh, W đổi dụng cụ rồi dùng Q/E/R của chính thế mới. Lượt chổi dùng E đi xuyên bia và để Wet Floor, sau đó R quanh vị trí kết thúc. Lượt xô giữ cùng bia di động cho Q hoặc Bubble rồi đặt Flood tại vị trí mới.

## Idle

### Cảnh thử

Quay Mop chéo về camera. Lặp idle với hai thế, đặt dấu gót để thấy thân nhún còn chân bám sàn. Cho xô ở gần camera để đọc độ trễ mặt nước.

### Hoạt ảnh và các lớp hiệu ứng

Nhân viên ca đêm tạp dề vàng khăn xanh, chân bám sàn. Thân nhún lên xuống 0,14 đơn vị và squash 2,5% ở chu kỳ 1,6 giây. Đầu chổi quét nhẹ sát đất hoặc nước trong xô lắc trễ hai frame.

1. Chổi chạm sàn, tay chỉ trượt dọc cán vừa đủ để bù nhún.
2. Xô cho mặt nước trễ 2 frame, 2 gợn nhỏ phản chiếu dọc lòng xô.
3. Thử biên độ 0,08–0,18 và tắt riêng dao động đạo cụ.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Đặt bia ở khoảng cách đánh xa của game, cho bia bước cắt đường giọt. Luân phiên chổi và xô với cùng bia, thêm lượt hụt để thấy nước không bắn từ bia.

### Hoạt ảnh và các lớp hiệu ứng

Kéo đạo cụ sau hông 0,15 giây, vung vai và búng giọt sáng bay 0,26 giây. Kéo vệt thon sáng ở đầu, dập lóe ở bia rồi bắn 8 giọt rơi theo trọng lực. Xô hất cổ tay, chổi quất ngang. Luân phiên hai lượt.

1. Chổi vung ngang và hạ thấp vai, xô giật cổ tay từ dưới lên.
2. Lõi giọt trắng ngà, vỏ cyan, hướng quay theo tangent đường bay.
3. Đuôi 7 đoạn có bề rộng giảm theo bình phương.
4. 8 giọt va chạm chia cao/thấp, vòng sát sàn lan trong 0,25 giây.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Sweep / Bucket Toss

### Cảnh thử

Chổi: đặt một bia trong nón và một ngoài cạnh, chỉ bia trong bị đẩy. Xô: đặt vòng xa hơn và cho một bia rời vòng trước 0,45 giây, nó không nhận chớp hoặc chậm.

### Hoạt ảnh và các lớp hiệu ứng

Chổi: giữ nón 90° trên sàn, tích 0,12 giây rồi vung một cung vàng thấp, bia bật lùi và văng giọt dọc mép nón. Xô: giữ vòng rơi, ném xô xoay theo cung cao, nổ đúng 0,45 giây, rải 12–20 giọt (to cạnh tâm, nhỏ ngoài mép) và một sóng mỏng, bia lóe một nhịp.

1. Chổi: đầu chổi cắm thấp, lõi cung hai tông vàng quét từ trái sang phải, mỗi đầu cung tạo một rãnh sàn ngắn.
2. Chổi: 8–12 giọt bật dọc hướng đẩy, lóe trên bia vào 0,12 giây, cung co từ đuôi.
3. Xô: miệng xô đi trước đường parabol, xoay 1 vòng, 4 giọt rơi sớm lệch nhịp.
4. Xô: tại 0,45 giây, dựng lõi bọt trắng 1 frame rồi cho giọt cao/thấp theo trọng lực, mép tròn nở dưới chân bia.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Switch Gear

### Cảnh thử

Bắt đầu bằng chổi, chuyển sang xô tại mốc sàn cố định, rồi thử chiều ngược lại. Cho Mop chạy cùng quãng đường trước và trong buff. Bia đứng yên suốt hai lượt.

### Hoạt ảnh và các lớp hiệu ứng

Khụy gối, kéo dụng cụ cũ về hông và xoay trọn vòng. Ở giữa cú xoay lóe một frame, hoán đổi dụng cụ trong silhouette rồi thả một nhúm giọt và vòng thấp. Thử cả hai chiều, để hai vệt chân ngắn gợi buff 1,5 giây.

1. Nén gối 0,12 giây, xoay người rồi đánh dấu frame đổi đạo cụ bằng lóe hẹp.
2. Ở lượt chổi sang xô, giọt nặng rơi xuống. Xô sang chổi, vệt vàng xoắn theo cán.
3. Cho hai vệt ngắn sát gót, kết thúc tách khỏi lớp đổi đạo cụ.
4. Hai lượt đều giữ bia yên.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Mop Slide / Soap Bubble

### Cảnh thử

Chổi: Mop đi từ A sang B xuyên bia, bia thứ hai bước vào Wet Floor trong 3 giây rồi bước ra. Xô: Mop giữ A, đặt Bubble ở B, một bia rời vòng trước 0,7 giây và một bia ở lại để nhận chậm.

### Hoạt ảnh và các lớp hiệu ứng

Chổi: chúi thân, chân dẫn trượt sát sàn, quét nước ra hai bên. Để vệt Wet Floor 3 giây, mép giữ rõ và giọt lắng dần. Xô: tay hất một vòng màng xà phòng ở tâm bia, bubble nở có viền hai tông đến 0,7 giây thì vỡ. Mảnh màng co, giọt bật lên, bia lóe và sóng lan.

1. Chổi: tạo hai luồng nước song song với đường trượt, mỗi bên 6 giọt theo hướng ngược gia tốc.
2. Chổi: mép Wet Floor cố định, sóng dọc vệt nhỏ dần đến hết 3 giây.
3. Xô: lõi màng có hai cạnh sáng lệch hướng nhìn, đỉnh rung 3% khi gần đầy.
4. Xô: nổ mảnh màng theo lát, 14 giọt rơi thành vòng, chớp bia ở 0,7 giây.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Mop Up / Flood

### Cảnh thử

Chổi: đặt một bia sát Mop và một ngoài biên vòng, theo dõi từng nhịp trong 3,5 giây. Xô: từ A cast Flood ở B, cho bia bước vào rồi ra giữa 4,5 giây. Tâm nước luôn nằm ở B.

### Hoạt ảnh và các lớp hiệu ứng

Chổi: trụ một chân xoay, vệt chổi chạy quanh tâm 3,5 giây, tạo rãnh xoắn và sóng thấp mỗi 0,5 giây. Xô: hất qua đầu, lan nước từ tâm bia tới biên rõ và giữ 4,5 giây. Bọt xếp từng dải từ tâm ra biên, bia lóe từng nhịp, cuối chiêu mặt nước rút về khe.

1. Chổi: xoay mẫu chậm một vòng trước, thêm cung sáng sát đầu chổi và 2 vệt xoắn lệch pha.
2. Chổi: mỗi xung 0,5 giây nhấc bọt ở mép rồi co, giữ biên đủ 3,5 giây.
3. Xô: dải nước chạy ngang từ điểm rơi ra mép, dùng lõi cyan và gờ bọt trắng thuôn.
4. Xô: giữa vùng và mép đều có sóng con, mặt nước rút theo 3 dải khi hết 4,5 giây.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## Bonus · Một lượt showcase Mop

### So riêng hai lượt Q

1. **Báo chiêu.** Chổi vẽ nón 90° từ chân Mop, xô vẽ vòng ở điểm rơi. Hai dấu giữ tâm và biên cố định trong lúc pose và hiệu ứng chuyển động.
2. **Đầu hiệu ứng.** Chổi quét bằng một lưỡi cung vàng viền trắng, dày tại đầu chổi. Xô xoay một vòng trên đường parabol, miệng xô hướng xuống tại điểm rơi.
3. **Vệt theo sau.** Cung chổi có ba lát tối dần theo chiều quét. Xô để lại bốn giọt rơi sớm, lệch mỗi 1–2 frame, từng giọt xoay theo vector vận tốc.
4. **Tác động.** Lượt chổi chớp tại 0,12 giây và bật bia ra theo hướng quét. Lượt xô chớp tại 0,45 giây, dựng cụm bọt ở tâm rồi cho sóng mỏng lan tới biên.
5. **Hậu hiệu ứng.** Giọt to rơi gần tâm, giọt nhỏ văng xa. Cho giọt bẹp lại khi chạm sàn, co về điểm và biến mất. Cho tắt riêng báo chiêu, đầu, vệt, sóng và giọt. Chỉnh độ cao xô, độ lệch nhịp, chiều dài vệt và độ nảy.

### Đạo cụ Flood

Dựng một biển sàn ướt gập bằng hai tấm nhựa vàng. Trong lượt Flood, biển nghiêng lần lượt 8°, 18° rồi trượt trên sóng và úp xuống. Từng phần của chân biển chạm đất lệch 1–2 frame. Cho 5 giọt nhỏ bắn ở cú chạm cuối, còn bia vẫn dùng phản ứng Flood chuẩn. Đặt nút bật/tắt riêng, chỉnh khối lượng mô phỏng và độ nảy. Biển chỉ là đạo cụ showcase.
