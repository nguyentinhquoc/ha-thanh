/**
 * Nội dung ban đầu của 6 trang dịch vụ (bản nháp để phòng khám sửa lại trong admin → "Trang dịch vụ").
 * Seed chỉ tạo dịch vụ khi slug chưa có, nên không ghi đè nội dung đã sửa.
 *
 * Nguyên tắc: không hứa chắc chắn kết quả, không bịa lời khách / tên bác sĩ / số liệu của phòng khám.
 * Các trường nhiều dòng: highlights, steps = "Tiêu đề | mô tả"; priceItems = "Gói | Giá | mô tả"; signs, concerns = mỗi dòng 1 ý.
 */

export interface SeedServicePage {
  name: string;
  slug: string;
  menuLabel?: string;
  icon: string;
  showOnHome?: boolean;
  heroTitle: string;
  heroLead: string;
  coverAlt?: string;
  hotline?: string;
  highlights: string;
  signs: string;
  steps: string;
  content: string;
  priceItems: string;
  concerns: string;
  schemaType: 'MedicalProcedure' | 'MedicalTherapy';
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  /** [câu hỏi, câu trả lời (chữ thường, seed tự bọc <p>)] */
  faqs: [string, string][];
}

const lines = (...items: string[]) => items.join('\n');

export const SERVICE_PAGES: SeedServicePage[] = [
  // ───────────────────────────── 1. Cắt bao quy đầu ─────────────────────────────
  {
    name: 'Cắt bao quy đầu',
    slug: 'cat-bao-quy-dau',
    icon: 'bi-gender-male',
    heroTitle: 'Cắt bao quy đầu tại Ninh Bình – nhẹ nhàng, kín đáo, về trong ngày',
    heroLead:
      'Bác sĩ chuyên khoa Ngoại trực tiếp thăm khám và thực hiện thủ thuật cắt bao quy đầu cho trẻ em và người lớn bị hẹp, dài hoặc viêm bao quy đầu. Gây tê tại chỗ, phòng thủ thuật vô khuẩn, tư vấn riêng tư và báo giá rõ ràng trước khi làm.',
    coverAlt: 'Bác sĩ Phòng khám Ngoại Hà Thành tư vấn cắt bao quy đầu',
    highlights: lines(
      'Bác sĩ chuyên khoa thực hiện | Bác sĩ Ngoại khoa nhiều năm công tác tại bệnh viện công lớn trực tiếp khám và làm thủ thuật.',
      'Gây tê tại chỗ, nhẹ nhàng | Trong lúc làm hầu như không đau; thủ thuật khoảng 30–60 phút, không cần nằm viện.',
      'Kín đáo tuyệt đối | Tư vấn riêng, phòng thủ thuật riêng, thông tin người bệnh được bảo mật.',
      'Theo dõi sau thủ thuật | Hướng dẫn chăm sóc tại nhà, hẹn tái khám và hỗ trợ qua điện thoại, Zalo.',
    ),
    signs: lines(
      'Không lộn được bao quy đầu để lộ quy đầu, kể cả khi cương',
      'Bao quy đầu phồng lên khi đi tiểu, tia tiểu nhỏ hoặc tiểu khó',
      'Bao quy đầu dài, trùm kín quy đầu, khó vệ sinh',
      'Hay viêm, ngứa, sưng đỏ, có mùi hoặc chảy dịch ở đầu dương vật',
      'Đau, căng tức hoặc rách da bao quy đầu khi cương, khi quan hệ',
      'Bao quy đầu bị nghẹt sau khi lộn xuống, khó kéo lên lại',
    ),
    steps: lines(
      'Thăm khám & tư vấn | Bác sĩ kiểm tra, xác định có cần cắt hay không, giải thích phương pháp và báo chi phí trước.',
      'Chuẩn bị | Làm các kiểm tra cần thiết theo chỉ định, vệ sinh và sát khuẩn vùng thủ thuật.',
      'Thực hiện thủ thuật | Gây tê tại chỗ, bác sĩ cắt và khâu thẩm mỹ trong phòng thủ thuật vô khuẩn.',
      'Nghỉ ngơi & về nhà | Theo dõi ngắn sau thủ thuật, nhận thuốc và hướng dẫn chăm sóc rồi về trong ngày.',
      'Tái khám | Kiểm tra vết thương theo lịch hẹn, bác sĩ hỗ trợ khi có bất thường.',
    ),
    content: `
<p>Bạn đang tìm nơi <strong>cắt bao quy đầu ở Ninh Bình</strong> an toàn, kín đáo? Dưới đây là những điều nên biết trước khi thực hiện: khi nào cần cắt, quy trình, cách chăm sóc sau thủ thuật và vì sao nhiều người chọn Phòng khám Ngoại Hà Thành.</p>

<h2>Cắt bao quy đầu là gì?</h2>
<p>Cắt bao quy đầu là thủ thuật loại bỏ phần da thừa (bao quy đầu) trùm lên quy đầu dương vật, giúp quy đầu lộ ra thông thoáng. Đây là một trong những thủ thuật ngoại khoa phổ biến ở nam giới, thực hiện dưới gây tê tại chỗ và người bệnh có thể về nhà trong ngày.</p>
<p>Không phải ai cũng cần cắt bao quy đầu. Bác sĩ chỉ tư vấn cắt khi bao quy đầu gây cản trở vệ sinh, tiểu tiện, sinh hoạt hoặc gây viêm nhiễm tái đi tái lại.</p>

<h2>Khi nào nên cắt bao quy đầu?</h2>
<p>Bạn nên đi khám để bác sĩ đánh giá khi gặp một trong các tình trạng sau:</p>
<ul>
  <li><strong>Hẹp bao quy đầu:</strong> lỗ bao quy đầu hẹp, không lộn được để lộ quy đầu, khi tiểu bao quy đầu phồng lên.</li>
  <li><strong>Dài bao quy đầu:</strong> da bao quy đầu trùm kín quy đầu kể cả khi cương, khó vệ sinh, dễ tích tụ bựa sinh dục.</li>
  <li><strong>Viêm bao quy đầu tái phát:</strong> thường xuyên ngứa, sưng đỏ, đau rát, có mùi khó chịu.</li>
  <li><strong>Nghẹt bao quy đầu:</strong> bao quy đầu bị kẹt sau khi lộn xuống, gây sưng đau. Đây là tình trạng cần đến cơ sở y tế sớm.</li>
</ul>
<p>Xem chi tiết từng dấu hiệu tại bài <a href="/dich-vu/cat-bao-quy-dau/dau-hieu">Dấu hiệu cần cắt bao quy đầu</a>.</p>

<h3>Trẻ em có cần cắt bao quy đầu không?</h3>
<p>Ở trẻ nhỏ, hẹp bao quy đầu thường là sinh lý và có thể tự cải thiện theo tuổi. Phụ huynh không nên tự ý lộn mạnh bao quy đầu cho trẻ. Bác sĩ sẽ thăm khám để tư vấn theo dõi, điều trị bảo tồn hay thời điểm thực hiện thủ thuật phù hợp.</p>

<h2>Lợi ích của cắt bao quy đầu</h2>
<ul>
  <li><strong>Vệ sinh dễ dàng:</strong> quy đầu thông thoáng, không còn tích tụ chất bẩn.</li>
  <li><strong>Giảm nguy cơ viêm nhiễm:</strong> hạn chế viêm bao quy đầu, nhiễm trùng tiểu và góp phần giảm nguy cơ một số bệnh lây qua đường tình dục.</li>
  <li><strong>Cải thiện sinh hoạt:</strong> hết đau rát, vướng víu khi quan hệ.</li>
  <li><strong>Tự tin hơn:</strong> không còn mặc cảm về ngoại hình vùng kín.</li>
</ul>
<p>Tìm hiểu thêm tại <a href="/dich-vu/cat-bao-quy-dau/loi-ich">Lợi ích khi cắt bao quy đầu</a>.</p>

<h2>Quy trình cắt bao quy đầu tại Phòng khám Ngoại Hà Thành</h2>
<p>Bác sĩ thăm khám, giải thích rõ tình trạng và báo chi phí trước khi thực hiện. Thủ thuật được làm dưới gây tê tại chỗ trong phòng vô khuẩn, thường kéo dài khoảng 30–60 phút tùy trường hợp. Sau thủ thuật, người bệnh được theo dõi ngắn, nhận thuốc theo chỉ định và về nhà trong ngày.</p>
<p>Xem từng bước tại <a href="/dich-vu/cat-bao-quy-dau/quy-trinh">Quy trình cắt bao quy đầu</a>.</p>

<h2>Chăm sóc sau khi cắt bao quy đầu</h2>
<p>Chăm sóc đúng cách giúp vết thương mau lành và hạn chế biến chứng:</p>
<ul>
  <li>Giữ vết thương khô, sạch; thay băng và vệ sinh đúng hướng dẫn.</li>
  <li>Dùng thuốc đúng đơn bác sĩ kê, không tự ý bôi thuốc lạ.</li>
  <li>Mặc quần lót rộng, thoáng; hạn chế vận động mạnh, đạp xe trong những ngày đầu.</li>
  <li>Kiêng quan hệ, thủ dâm khoảng 4–6 tuần hoặc theo lời dặn của bác sĩ.</li>
  <li>Liên hệ ngay nếu chảy máu nhiều, sưng đau tăng dần, sốt hoặc vết thương chảy mủ.</li>
</ul>
<p>Hướng dẫn đầy đủ: <a href="/dich-vu/cat-bao-quy-dau/cham-soc">Chăm sóc sau cắt bao quy đầu</a>.</p>

<h2>Vì sao chọn Phòng khám Ngoại Hà Thành?</h2>
<p>Phòng khám tại số 52 Tuệ Tĩnh, TP. Ninh Bình, mở cửa đến 22h cả thứ 7 và chủ nhật, thuận tiện cho người đi làm và học sinh. Bác sĩ chuyên khoa trực tiếp thăm khám, tư vấn riêng tư và báo giá rõ ràng sau khi khám, không phát sinh ngoài báo giá. Xem <a href="/chi-phi">bảng giá tham khảo</a> hoặc gọi hotline để được tư vấn trước.</p>
`.trim(),
    priceItems: lines(
      'Trẻ em | Liên hệ | Khám, tư vấn cho phụ huynh và thủ thuật nhẹ nhàng phù hợp độ tuổi',
      'Người lớn | Liên hệ | Hẹp, dài hoặc viêm bao quy đầu tái phát',
      'Trường hợp đặc biệt | Liên hệ | Hẹp nặng, viêm dính bao quy đầu – báo giá sau thăm khám',
      'Tái khám, thay băng | Liên hệ | Theo lịch hẹn của bác sĩ',
    ),
    concerns: lines('Hẹp bao quy đầu', 'Dài bao quy đầu', 'Viêm bao quy đầu', 'Cắt bao quy đầu cho trẻ', 'Tái khám sau cắt'),
    schemaType: 'MedicalProcedure',
    seoTitle: 'Cắt bao quy đầu Ninh Bình – Nhẹ nhàng, kín đáo | Hà Thành',
    seoDescription:
      'Cắt bao quy đầu tại Ninh Bình cho trẻ em và người lớn: bác sĩ chuyên khoa thực hiện, gây tê tại chỗ, về trong ngày, tư vấn kín đáo. Gọi 0913 176 135.',
    focusKeyword: 'cắt bao quy đầu Ninh Bình',
    faqs: [],
  },

  // ───────────────────────────── 2. Hội chứng ống cổ tay ─────────────────────────────
  {
    name: 'Hội chứng ống cổ tay',
    slug: 'hoi-chung-ong-co-tay',
    menuLabel: 'Hội chứng ống cổ tay',
    icon: 'bi-hand-index-thumb',
    hotline: '0983816626',
    heroTitle: 'Điều trị hội chứng ống cổ tay tại Ninh Bình – hết tê bì, cầm nắm chắc tay',
    heroLead:
      'Tê bì, châm chích ngón tay, đau tăng về đêm phải vẩy tay mới đỡ? Đó có thể là hội chứng ống cổ tay. Bác sĩ chuyên khoa Ngoại thăm khám, chẩn đoán đúng nguyên nhân và điều trị theo mức độ: bảo tồn, tiêm phong bế hoặc phẫu thuật giải phóng ống cổ tay.',
    coverAlt: 'Bác sĩ khám hội chứng ống cổ tay tại Phòng khám Ngoại Hà Thành',
    highlights: lines(
      'Chẩn đoán đúng nguyên nhân | Nghiệm pháp lâm sàng và cận lâm sàng phù hợp, phân biệt với thoái hóa cột sống cổ, viêm gân.',
      'Điều trị theo mức độ | Ưu tiên phương pháp ít xâm lấn; chỉ phẫu thuật khi thật sự cần.',
      'Gây tê tại chỗ, về trong ngày | Thủ thuật và phẫu thuật thực hiện dưới gây tê, người bệnh tỉnh táo.',
      'Hướng dẫn phục hồi | Bài tập cổ tay, ngón tay và lịch tái khám để bàn tay khỏe lại, hạn chế tái phát.',
    ),
    signs: lines(
      'Tê bì, châm chích ở ngón cái, ngón trỏ, ngón giữa và một nửa ngón áp út',
      'Tê, đau tăng về đêm – thức giấc phải vẩy tay, xoa bóp mới đỡ',
      'Đau lan từ cổ tay lên cẳng tay, có khi lên tới vai',
      'Cầm nắm yếu, hay đánh rơi đồ vật',
      'Khó làm động tác tinh tế: cài cúc áo, cầm bút, cầm đũa',
      'Tê tăng khi cầm điện thoại, lái xe máy hoặc gõ phím lâu',
      'Teo, lõm cơ vùng gốc ngón cái',
    ),
    steps: lines(
      'Đặt lịch & tiếp đón | Đặt lịch qua hotline, Zalo hoặc form; nhân viên hướng dẫn thủ tục nhanh gọn.',
      'Thăm khám lâm sàng | Bác sĩ hỏi bệnh, làm nghiệm pháp Tinel, Phalen, đánh giá cảm giác và sức cơ bàn tay.',
      'Cận lâm sàng khi cần | Chỉ định siêu âm, X-quang hoặc đo điện cơ để xác định mức độ chèn ép thần kinh.',
      'Tư vấn phác đồ | Giải thích tình trạng, phương pháp phù hợp và chi phí trước khi thực hiện.',
      'Điều trị & tái khám | Thực hiện điều trị, hướng dẫn chăm sóc, tập phục hồi và hẹn tái khám.',
    ),
    content: `
<p>Nếu bạn ở Ninh Bình và thường xuyên tê bì ngón tay, bài viết này giúp bạn hiểu rõ <strong>hội chứng ống cổ tay</strong>: nguyên nhân, dấu hiệu cảnh báo, các phương pháp điều trị tại Phòng khám Ngoại Hà Thành và cách phòng ngừa tái phát.</p>

<h2>Hội chứng ống cổ tay là gì?</h2>
<p>Ống cổ tay là một "đường hầm" hẹp ở mặt trước cổ tay, bên trong có dây thần kinh giữa và các gân gấp ngón tay. Khi đường hầm này bị thu hẹp hoặc các gân bị viêm, phù nề, dây thần kinh giữa bị chèn ép, gây tê bì, đau và yếu bàn tay. Tình trạng này gọi là hội chứng ống cổ tay – một trong những nguyên nhân thường gặp nhất gây tê tay ở người trưởng thành.</p>

<h2>Nguyên nhân và đối tượng dễ mắc</h2>
<p>Bệnh thường liên quan đến các động tác gập, duỗi cổ tay và cầm nắm lặp đi lặp lại trong thời gian dài:</p>
<ul>
  <li><strong>Dân văn phòng:</strong> gõ phím, dùng chuột nhiều giờ liền, cổ tay gập hoặc ngửa liên tục.</li>
  <li><strong>Nội trợ, việc nhà:</strong> băm chặt, vắt giặt, bế con – lặp lại động tác cầm nắm, xoay cổ tay.</li>
  <li><strong>Phụ nữ mang thai, sau sinh:</strong> thay đổi nội tiết gây giữ nước, phù nề mô mềm trong ống cổ tay.</li>
  <li><strong>Lao động tay chân:</strong> thợ cơ khí, thợ may, nông dân, người thường xuyên cầm máy rung.</li>
</ul>
<h3>Yếu tố làm tăng nguy cơ</h3>
<ul>
  <li>Nữ giới, tuổi trung niên.</li>
  <li>Đái tháo đường, suy giáp, viêm khớp dạng thấp, bệnh thận mạn.</li>
  <li>Gãy xương, chấn thương vùng cổ tay.</li>
  <li>Thừa cân, béo phì.</li>
</ul>

<h2>Để lâu, hội chứng ống cổ tay có thể gây gì?</h2>
<p>Nhiều người chủ quan vì nghĩ tê tay là chuyện bình thường. Tuy nhiên nếu dây thần kinh bị chèn ép kéo dài, bệnh có thể dẫn tới:</p>
<ul>
  <li><strong>Mất cảm giác đầu ngón tay:</strong> không còn cảm nhận nóng – lạnh, dễ bị bỏng, đứt tay mà không biết.</li>
  <li><strong>Teo cơ gốc ngón cái:</strong> bàn tay yếu, cầm nắm không chắc.</li>
  <li><strong>Giảm khả năng lao động, sinh hoạt:</strong> khó viết, cầm đũa, gõ phím; mất ngủ kéo dài vì đau về đêm.</li>
  <li><strong>Tổn thương thần kinh khó hồi phục:</strong> điều trị muộn, kể cả phẫu thuật, có thể không phục hồi hoàn toàn.</li>
</ul>
<p>Bạn nên đi khám khi tê bì kéo dài trên 2 tuần hoặc đã thấy yếu tay. Phát hiện sớm, điều trị sẽ nhẹ nhàng hơn.</p>

<h2>Các phương pháp điều trị hội chứng ống cổ tay</h2>
<p>Bác sĩ lựa chọn phương pháp theo mức độ bệnh của từng người, ưu tiên ít xâm lấn, an toàn.</p>
<h3>Điều trị bảo tồn</h3>
<p>Áp dụng cho trường hợp nhẹ, mới khởi phát, chưa yếu hay teo cơ. Người bệnh đeo nẹp giữ cổ tay ở tư thế trung tính (đặc biệt khi ngủ), dùng thuốc theo chỉ định, kết hợp vật lý trị liệu và bài tập trượt gân – thần kinh. Bác sĩ hướng dẫn điều chỉnh tư thế làm việc để giảm áp lực lên cổ tay.</p>
<h3>Tiêm phong bế ống cổ tay</h3>
<p>Bác sĩ tiêm một lượng nhỏ thuốc kháng viêm vào ống cổ tay, giúp giảm viêm, giảm phù nề quanh dây thần kinh giữa. Thủ thuật diễn ra trong vài phút tại phòng vô khuẩn. Số lần tiêm được giới hạn để đảm bảo an toàn.</p>
<h3>Phẫu thuật giải phóng ống cổ tay</h3>
<p>Chỉ định khi tê bì nặng, liên tục, đã yếu hoặc teo cơ, hoặc điều trị bảo tồn 2–3 tháng không cải thiện. Bác sĩ cắt dây chằng ngang cổ tay để giải phóng dây thần kinh giữa, qua đường mổ mở nhỏ ở lòng bàn tay hoặc qua nội soi. Phẫu thuật thực hiện dưới gây tê, đa số người bệnh có thể về trong ngày.</p>
<h3>Phục hồi sau điều trị</h3>
<p>Người bệnh được hướng dẫn chăm sóc vết mổ, bài tập vận động ngón tay – cổ tay và lịch tái khám. Công việc nhẹ thường trở lại sau 1–2 tuần; công việc dùng lực tay nhiều cần thời gian lâu hơn theo hướng dẫn của bác sĩ. Có thể kết hợp <a href="/dich-vu/massage-tri-lieu">massage trị liệu</a> để thư giãn cơ vùng cẳng tay, vai gáy.</p>

<h2>Phòng ngừa tái phát</h2>
<ul>
  <li>Giữ cổ tay thẳng khi gõ phím; dùng bàn phím, chuột có kê cổ tay.</li>
  <li>Nghỉ ngắn 5 phút sau mỗi 45–60 phút làm việc, xoay và duỗi nhẹ cổ tay.</li>
  <li>Tránh cầm nắm quá chặt, dùng lực mạnh liên tục.</li>
  <li>Kiểm soát tốt đường huyết, cân nặng và các bệnh nền.</li>
</ul>
`.trim(),
    priceItems: lines(
      'Khám & tư vấn | Liên hệ | Thăm khám lâm sàng, nghiệm pháp đánh giá thần kinh giữa',
      'Điều trị bảo tồn | Liên hệ | Nẹp cổ tay, thuốc theo chỉ định, hướng dẫn bài tập',
      'Tiêm phong bế ống cổ tay | Liên hệ | Thủ thuật vài phút trong phòng vô khuẩn',
      'Phẫu thuật giải phóng ống cổ tay | Liên hệ | Mổ mở hoặc nội soi – báo giá sau thăm khám',
    ),
    concerns: lines('Tê bì ngón tay', 'Đau, tê về đêm', 'Yếu tay, hay rơi đồ', 'Teo cơ gốc ngón cái', 'Đã khám nơi khác, muốn tư vấn thêm'),
    schemaType: 'MedicalProcedure',
    seoTitle: 'Điều trị hội chứng ống cổ tay Ninh Bình | Hà Thành',
    seoDescription:
      'Tê bì ngón tay, đau cổ tay về đêm? Phòng khám Ngoại Hà Thành Ninh Bình điều trị hội chứng ống cổ tay: bảo tồn, tiêm phong bế, phẫu thuật. Gọi 098 381 66 26.',
    focusKeyword: 'hội chứng ống cổ tay Ninh Bình',
    faqs: [
      [
        'Hội chứng ống cổ tay có tự khỏi được không?',
        'Một số trường hợp nhẹ, như ở phụ nữ mang thai, có thể giảm khi nguyên nhân mất đi. Tuy nhiên đa số trường hợp nặng dần nếu không điều trị, có thể dẫn đến teo cơ và mất cảm giác. Bạn nên đi khám khi tê bì kéo dài trên 2 tuần.',
      ],
      [
        'Khi nào cần phẫu thuật ống cổ tay?',
        'Bác sĩ cân nhắc phẫu thuật khi tê bì liên tục, yếu hoặc teo cơ gốc ngón cái, đo điện cơ cho thấy chèn ép nặng, hoặc đã điều trị bảo tồn 2–3 tháng không cải thiện.',
      ],
      [
        'Phẫu thuật ống cổ tay có đau không, bao lâu thì được về?',
        'Phẫu thuật thực hiện dưới gây tê nên trong lúc mổ người bệnh hầu như không đau. Đa số trường hợp có thể về nhà trong ngày và dùng thuốc giảm đau thông thường vài ngày đầu theo chỉ định.',
      ],
      [
        'Tiêm thuốc vào ống cổ tay có hại không?',
        'Tiêm tại chỗ do bác sĩ chuyên khoa thực hiện với liều phù hợp giúp giảm viêm, giảm tê nhanh. Số lần tiêm được giới hạn để tránh tác dụng phụ; nếu không cải thiện, bác sĩ sẽ tư vấn phương pháp khác.',
      ],
      [
        'Sau điều trị bao lâu thì làm việc lại được?',
        'Công việc văn phòng nhẹ thường trở lại sau khoảng 1–2 tuần; công việc cần dùng lực tay nhiều cần thời gian lâu hơn. Bác sĩ sẽ hướng dẫn cụ thể theo từng trường hợp.',
      ],
    ],
  },

  // ───────────────────────────── 3. Bó bột ─────────────────────────────
  {
    name: 'Bó bột',
    slug: 'bo-bot',
    menuLabel: 'Bó bột – nẹp cố định',
    icon: 'bi-bandaid',
    heroTitle: 'Bó bột gãy xương, bong gân tại Ninh Bình – cố định chắc, lành xương đúng tư thế',
    heroLead:
      'Ngã xe, chơi thể thao hay tai nạn sinh hoạt gây đau, sưng, biến dạng tay chân? Bác sĩ chuyên khoa Ngoại thăm khám, chỉ định chụp phim, nắn chỉnh khi cần và bó bột hoặc nẹp cố định đúng kỹ thuật, kèm hướng dẫn chăm sóc bột và lịch tái khám rõ ràng.',
    coverAlt: 'Bó bột cố định gãy xương tại Phòng khám Ngoại Hà Thành',
    highlights: lines(
      'Khám và đánh giá kỹ | Bác sĩ khám tổn thương, chỉ định chụp X-quang để xác định vị trí và mức độ gãy.',
      'Bột thạch cao hoặc bột nhẹ | Tư vấn loại bột phù hợp: thạch cao truyền thống hoặc bột sợi thủy tinh nhẹ, thoáng.',
      'Đúng tư thế, đúng kỹ thuật | Cố định đúng khớp trên – khớp dưới, giúp xương liền đúng trục, hạn chế di lệch.',
      'Theo dõi đến khi tháo bột | Hẹn chụp kiểm tra, chỉnh bột khi lỏng và hướng dẫn tập phục hồi sau tháo bột.',
    ),
    signs: lines(
      'Đau dữ dội tại chỗ sau ngã hoặc va đập, đau tăng khi cử động',
      'Sưng nề, bầm tím nhanh quanh vùng chấn thương',
      'Tay hoặc chân bị lệch trục, biến dạng, ngắn hơn bên kia',
      'Không thể cử động, không chịu được sức nặng lên chân bị đau',
      'Nghe tiếng "rắc" lúc chấn thương hoặc cảm giác lạo xạo khi chạm vào',
      'Bong gân cổ chân, cổ tay sưng to, đi lại khó khăn',
      'Bột đang bó bị lỏng, nứt, ướt hoặc gây đau, tê, phù nề đầu chi',
    ),
    steps: lines(
      'Tiếp nhận & sơ cứu | Đánh giá nhanh tổn thương, giảm đau và cố định tạm thời nếu cần.',
      'Khám & chụp phim | Bác sĩ khám kỹ, chỉ định chụp X-quang để xác định gãy xương, trật khớp hay bong gân.',
      'Nắn chỉnh khi cần | Với gãy di lệch phù hợp điều trị bảo tồn, bác sĩ nắn chỉnh dưới gây tê hoặc giảm đau.',
      'Bó bột hoặc nẹp | Cố định bằng bột thạch cao, bột sợi thủy tinh hoặc nẹp, kiểm tra lại tư thế sau bó.',
      'Tái khám & tháo bột | Hẹn kiểm tra, chụp phim theo dõi liền xương, tháo bột và hướng dẫn tập phục hồi.',
    ),
    content: `
<p>Cần <strong>bó bột ở Ninh Bình</strong> sau khi ngã hay chấn thương? Phòng khám Ngoại Hà Thành tiếp nhận các trường hợp gãy xương, bong gân, trật khớp phù hợp điều trị bảo tồn. Dưới đây là những điều bạn nên biết, từ sơ cứu đến khi tháo bột.</p>

<h2>Khi nào cần bó bột?</h2>
<p>Bó bột là phương pháp cố định xương, khớp bằng vật liệu cứng (bột thạch cao hoặc bột tổng hợp) để giữ vùng tổn thương đúng tư thế trong thời gian xương và mô mềm lành lại. Bó bột thường được chỉ định trong các trường hợp:</p>
<ul>
  <li><strong>Gãy xương kín không di lệch</strong> hoặc di lệch ít đã được nắn chỉnh về đúng vị trí.</li>
  <li><strong>Bong gân nặng, rách dây chằng</strong> ở cổ chân, cổ tay, khớp gối cần bất động.</li>
  <li><strong>Sau nắn trật khớp</strong> để khớp ổn định trở lại.</li>
  <li><strong>Sau một số phẫu thuật</strong> xương, gân cần cố định bảo vệ.</li>
</ul>
<p>Không phải chấn thương nào cũng cần bó bột. Một số trường hợp chỉ cần nẹp, băng thun hoặc nghỉ ngơi; một số gãy xương phức tạp, gãy hở hoặc di lệch nhiều cần chuyển phẫu thuật. Bác sĩ sẽ thăm khám và tư vấn hướng xử trí phù hợp.</p>

<h2>Sơ cứu đúng cách trước khi đến phòng khám</h2>
<ul>
  <li>Giữ yên vùng bị đau, không cố nắn, bẻ hay xoa bóp chỗ nghi gãy.</li>
  <li>Cố định tạm bằng nẹp gỗ, bìa cứng hoặc băng quấn nhẹ, gồm cả khớp trên và khớp dưới chỗ đau.</li>
  <li>Chườm lạnh (bọc khăn) 15–20 phút để giảm sưng đau, kê cao chi bị thương.</li>
  <li>Tháo nhẫn, vòng, đồng hồ ở tay bị thương trước khi sưng to.</li>
  <li>Gãy hở, chảy máu nhiều, biến dạng nặng hoặc chấn thương đầu, cột sống: gọi cấp cứu 115 hoặc đến bệnh viện gần nhất.</li>
</ul>

<h2>Bột thạch cao và bột sợi thủy tinh khác nhau thế nào?</h2>
<table>
  <thead><tr><th>Tiêu chí</th><th>Bột thạch cao</th><th>Bột sợi thủy tinh (bột nhẹ)</th></tr></thead>
  <tbody>
    <tr><td>Trọng lượng</td><td>Nặng hơn</td><td>Nhẹ, gọn</td></tr>
    <tr><td>Độ thoáng</td><td>Kém thoáng</td><td>Thoáng khí hơn</td></tr>
    <tr><td>Tiếp xúc nước</td><td>Phải giữ khô tuyệt đối</td><td>Chịu nước tốt hơn, vẫn nên hạn chế làm ướt</td></tr>
    <tr><td>Uốn theo hình chi</td><td>Rất tốt, phù hợp khi vừa nắn chỉnh</td><td>Tốt</td></tr>
    <tr><td>Chi phí</td><td>Thấp hơn</td><td>Cao hơn</td></tr>
  </tbody>
</table>
<p>Bác sĩ sẽ tư vấn loại bột phù hợp với vị trí tổn thương, giai đoạn điều trị và nhu cầu sinh hoạt của bạn.</p>

<h2>Chăm sóc khi đang bó bột</h2>
<ul>
  <li><strong>Kê cao chi bị bó</strong> cao hơn tim trong 2–3 ngày đầu để giảm sưng.</li>
  <li><strong>Cử động các ngón tay, ngón chân</strong> thường xuyên để máu lưu thông tốt.</li>
  <li><strong>Giữ bột khô, sạch:</strong> bọc túi nilon khi tắm; không tự cắt, sửa bột.</li>
  <li><strong>Không chọc que, vật nhọn vào trong bột</strong> để gãi vì dễ gây trầy xước, nhiễm trùng.</li>
  <li><strong>Không tự ý tháo bột</strong> hoặc đi lại, chống lực khi chưa được bác sĩ cho phép.</li>
</ul>
<h3>Dấu hiệu cần quay lại phòng khám ngay</h3>
<p>Đau tăng dữ dội không đỡ khi dùng thuốc, tê bì, ngón tay chân tím tái hoặc lạnh, sưng nề nhiều, bột quá chật, có mùi hôi, chảy dịch hoặc bột bị nứt, gãy. Đây có thể là dấu hiệu bột chèn ép, cần được kiểm tra kịp thời.</p>

<h2>Bó bột bao lâu thì tháo?</h2>
<p>Thời gian bó bột phụ thuộc vị trí, mức độ tổn thương, tuổi và sức khỏe của từng người. Với nhiều trường hợp gãy xương thông thường, thời gian cố định thường từ khoảng 3 đến 8 tuần; trẻ em thường liền xương nhanh hơn người lớn. Bác sĩ hẹn chụp phim kiểm tra và quyết định thời điểm tháo bột khi xương đã liền đủ vững.</p>

<h2>Phục hồi sau tháo bột</h2>
<p>Sau thời gian bất động, khớp thường cứng và cơ yếu đi. Bạn sẽ được hướng dẫn bài tập vận động tăng dần để lấy lại tầm vận động và sức cơ. Có thể kết hợp <a href="/dich-vu/massage-tri-lieu">massage trị liệu</a> theo chỉ định để giảm co cứng, giúp hồi phục nhanh hơn.</p>
`.trim(),
    priceItems: lines(
      'Khám & tư vấn chấn thương | Liên hệ | Bác sĩ thăm khám, đánh giá tổn thương',
      'Bó bột thạch cao | Liên hệ | Tùy vị trí và kích thước bột',
      'Bó bột sợi thủy tinh (bột nhẹ) | Liên hệ | Nhẹ, thoáng, chịu nước tốt hơn',
      'Nẹp cố định | Liên hệ | Bong gân, chấn thương nhẹ',
      'Tháo bột & kiểm tra | Liên hệ | Hướng dẫn tập phục hồi sau tháo bột',
    ),
    concerns: lines('Nghi gãy xương', 'Bong gân, trật khớp', 'Thay bột, chỉnh bột', 'Tháo bột', 'Tái khám sau bó bột'),
    schemaType: 'MedicalProcedure',
    seoTitle: 'Bó bột gãy xương, bong gân tại Ninh Bình | Hà Thành',
    seoDescription:
      'Bó bột gãy xương, bong gân tại Ninh Bình: bác sĩ chuyên khoa thăm khám, nắn chỉnh, bó bột thạch cao hoặc bột nhẹ, theo dõi đến khi tháo bột. Gọi 0913 176 135.',
    focusKeyword: 'bó bột Ninh Bình',
    faqs: [
      [
        'Bó bột bao lâu thì được tháo?',
        'Tùy vị trí và mức độ tổn thương. Nhiều trường hợp gãy xương thông thường cần cố định khoảng 3–8 tuần; bác sĩ sẽ hẹn chụp phim kiểm tra để quyết định thời điểm tháo bột.',
      ],
      [
        'Nên chọn bột thạch cao hay bột sợi thủy tinh?',
        'Bột thạch cao dễ uốn theo hình chi, phù hợp giai đoạn vừa nắn chỉnh và chi phí thấp hơn. Bột sợi thủy tinh nhẹ, thoáng và chịu nước tốt hơn. Bác sĩ sẽ tư vấn loại phù hợp với tổn thương của bạn.',
      ],
      [
        'Đang bó bột thấy tê, đau tăng thì phải làm sao?',
        'Hãy kê cao chi và cử động nhẹ các ngón. Nếu vẫn đau tăng, tê bì, đầu ngón tím hoặc lạnh, cần quay lại phòng khám ngay để kiểm tra vì có thể bột đang chèn ép.',
      ],
      [
        'Bị bong gân có cần bó bột không?',
        'Bong gân nhẹ thường chỉ cần nghỉ ngơi, chườm lạnh, băng ép và kê cao. Bong gân nặng, rách dây chằng có thể cần nẹp hoặc bó bột. Bác sĩ khám để xác định mức độ và loại trừ gãy xương.',
      ],
      [
        'Tháo bột xong tay chân bị cứng có sao không?',
        'Khớp cứng và cơ yếu sau thời gian bất động là thường gặp. Bạn nên tập vận động theo hướng dẫn, có thể kết hợp vật lý trị liệu hoặc massage trị liệu để phục hồi nhanh hơn.',
      ],
    ],
  },

  // ───────────────────────────── 4. Găm bi ─────────────────────────────
  {
    name: 'Găm bi',
    slug: 'gam-bi',
    menuLabel: 'Găm bi',
    icon: 'bi-stars',
    heroTitle: 'Găm bi dương vật tại Ninh Bình – kín đáo, đúng quy trình y khoa',
    heroLead:
      'Găm bi là thủ thuật thẩm mỹ nam khoa đặt bi y tế dưới da dương vật theo mong muốn của người bệnh. Bác sĩ chuyên khoa Ngoại tư vấn riêng tư, khám kỹ trước khi làm, thực hiện dưới gây tê tại chỗ trong phòng vô khuẩn và theo dõi sau thủ thuật.',
    coverAlt: 'Tư vấn găm bi kín đáo tại Phòng khám Ngoại Hà Thành',
    highlights: lines(
      'Tư vấn riêng, kín đáo | Trao đổi trực tiếp với bác sĩ nam, thông tin cá nhân được bảo mật.',
      'Khám kỹ trước khi làm | Đánh giá da dương vật, bệnh lý kèm theo để quyết định có phù hợp hay không.',
      'Vô khuẩn, gây tê tại chỗ | Dụng cụ tiệt trùng, bi y tế có nguồn gốc rõ ràng, thủ thuật nhanh gọn.',
      'Hỗ trợ tháo bi, xử lý biến chứng | Tiếp nhận cả trường hợp đã găm bi ở nơi khác bị viêm, lệch, đào thải bi.',
    ),
    signs: lines(
      'Muốn tăng sự tự tin và cảm giác trong đời sống vợ chồng',
      'Đang cân nhắc găm bi và cần bác sĩ tư vấn rủi ro trước khi làm',
      'Đã găm bi ở nơi khác, nay sưng đỏ, đau hoặc chảy dịch quanh bi',
      'Bi bị lệch vị trí, lồi lên da hoặc có dấu hiệu bị đẩy ra ngoài',
      'Muốn tháo bi đã găm trước đây',
    ),
    steps: lines(
      'Tư vấn riêng | Bác sĩ lắng nghe mong muốn, giải thích lợi ích, rủi ro và các lựa chọn khác.',
      'Khám & kiểm tra | Khám da dương vật, hỏi tiền sử bệnh, làm xét nghiệm cần thiết theo chỉ định.',
      'Thực hiện thủ thuật | Sát khuẩn, gây tê tại chỗ, đặt bi qua đường rạch rất nhỏ trong phòng vô khuẩn.',
      'Hướng dẫn chăm sóc | Dặn dò vệ sinh, dùng thuốc, thời gian kiêng quan hệ và dấu hiệu cần quay lại.',
      'Tái khám | Kiểm tra vết găm, vị trí bi và xử lý sớm nếu có bất thường.',
    ),
    content: `
<p>Nhiều nam giới ở Ninh Bình tìm hiểu về <strong>găm bi</strong> nhưng ngại hỏi trực tiếp. Bài viết dưới đây giải thích găm bi là gì, ai nên và không nên làm, rủi ro có thể gặp và cách chăm sóc, để bạn tự tin đưa ra quyết định.</p>

<h2>Găm bi dương vật là gì?</h2>
<p>Găm bi (còn gọi là cấy bi, đặt bi dương vật) là thủ thuật thẩm mỹ đặt một hoặc vài viên bi nhỏ bằng vật liệu y tế dưới lớp da thân dương vật. Mục đích chủ yếu là thay đổi hình dáng bề mặt và tăng cảm giác cọ xát khi quan hệ theo mong muốn của người bệnh.</p>
<p>Găm bi không phải là phương pháp điều trị bệnh, không làm dương vật to hay dài hơn và không điều trị rối loạn cương dương hay xuất tinh sớm. Vì vậy, quyết định găm bi nên được cân nhắc kỹ sau khi trao đổi với bác sĩ và với bạn đời.</p>

<h2>Ai phù hợp và không phù hợp găm bi?</h2>
<h3>Có thể cân nhắc khi</h3>
<ul>
  <li>Nam giới trưởng thành, sức khỏe ổn định, hiểu rõ lợi ích và rủi ro.</li>
  <li>Da dương vật khỏe mạnh, không viêm nhiễm.</li>
  <li>Có nhu cầu thẩm mỹ rõ ràng và đã được bác sĩ tư vấn đầy đủ.</li>
</ul>
<h3>Không nên găm bi khi</h3>
<ul>
  <li>Đang viêm nhiễm da, viêm bao quy đầu, viêm niệu đạo hoặc mắc bệnh lây truyền qua đường tình dục chưa điều trị.</li>
  <li>Đái tháo đường kiểm soát kém, rối loạn đông máu, suy giảm miễn dịch.</li>
  <li>Có sẹo xơ, cong dương vật hoặc bệnh lý dương vật cần điều trị trước.</li>
  <li>Bạn đời có nguy cơ tổn thương niêm mạc hoặc không đồng thuận.</li>
</ul>

<h2>Quy trình găm bi tại Phòng khám Ngoại Hà Thành</h2>
<p>Bác sĩ tư vấn riêng, khám kỹ và giải thích rõ chi phí trước khi làm. Thủ thuật được thực hiện dưới gây tê tại chỗ, qua một đường rạch rất nhỏ, dụng cụ vô khuẩn và bi y tế có nguồn gốc rõ ràng. Sau thủ thuật, người bệnh được theo dõi ngắn và về trong ngày cùng hướng dẫn chăm sóc chi tiết.</p>

<h2>Rủi ro có thể gặp</h2>
<p>Như mọi can thiệp ngoại khoa, găm bi có thể gặp một số biến chứng, đặc biệt khi thực hiện ở nơi không đảm bảo vô khuẩn hoặc chăm sóc sau không đúng:</p>
<ul>
  <li>Sưng, đau, bầm tím vùng găm trong vài ngày đầu.</li>
  <li>Nhiễm trùng, chảy dịch, áp xe quanh bi.</li>
  <li>Bi di lệch, lồi lên da hoặc bị cơ thể đào thải ra ngoài.</li>
  <li>Đau hoặc trầy xước niêm mạc cho bạn đời khi quan hệ; tăng nguy cơ rách bao cao su.</li>
</ul>
<p>Phần lớn biến chứng có thể xử lý nếu phát hiện sớm. Nếu bạn đã găm bi ở nơi khác và thấy bất thường, hãy đến khám để bác sĩ đánh giá và tháo bi khi cần.</p>

<h2>Chăm sóc sau găm bi</h2>
<ul>
  <li>Giữ vết găm khô, sạch, vệ sinh nhẹ nhàng theo hướng dẫn.</li>
  <li>Dùng thuốc đúng đơn bác sĩ kê; không tự nặn, ấn hay di chuyển bi.</li>
  <li>Kiêng quan hệ, thủ dâm khoảng 3–4 tuần hoặc theo lời dặn của bác sĩ.</li>
  <li>Mặc quần lót thoáng, vừa vặn; hạn chế vận động mạnh vài ngày đầu.</li>
  <li>Quay lại ngay nếu sưng đỏ tăng dần, chảy mủ, sốt hoặc bi lồi lên da.</li>
</ul>

<h2>Nên hỏi bác sĩ những gì trước khi găm bi?</h2>
<ul>
  <li>Bi làm bằng vật liệu gì, có nguồn gốc rõ ràng không?</li>
  <li>Số lượng và vị trí đặt bi nào phù hợp với cơ thể và mong muốn của mình?</li>
  <li>Thời gian hồi phục, khi nào sinh hoạt và quan hệ trở lại được?</li>
  <li>Chi phí đã gồm thuốc, tái khám chưa?</li>
  <li>Nếu có biến chứng hoặc muốn tháo bi thì xử lý thế nào?</li>
</ul>
<p>Một bác sĩ tận tâm sẽ trả lời rõ ràng từng câu hỏi và không thúc ép bạn quyết định ngay.</p>

<h2>Tư vấn kín đáo, không ngại ngùng</h2>
<p>Phòng khám có lối vào thuận tiện, phòng tư vấn riêng và làm việc đến 22h, phù hợp cho người bận rộn. Ngoài găm bi, bác sĩ cũng tư vấn các vấn đề nam khoa khác như <a href="/dich-vu/cat-bao-quy-dau">cắt bao quy đầu</a>. Bạn có thể gọi hotline hoặc nhắn Zalo để được giải đáp trước khi đến.</p>
`.trim(),
    priceItems: lines(
      'Khám & tư vấn | Liên hệ | Riêng tư, kín đáo',
      'Găm bi | Liên hệ | Số lượng và vị trí bi theo tư vấn',
      'Tháo bi / xử lý biến chứng | Liên hệ | Báo giá sau thăm khám',
    ),
    concerns: lines('Tư vấn găm bi', 'Tháo bi, chỉnh bi', 'Biến chứng sau găm bi ở nơi khác'),
    schemaType: 'MedicalProcedure',
    seoTitle: 'Găm bi dương vật Ninh Bình – Kín đáo, an toàn | Hà Thành',
    seoDescription:
      'Găm bi dương vật tại Ninh Bình: bác sĩ nam khoa tư vấn riêng, gây tê tại chỗ, phòng vô khuẩn, hỗ trợ tháo bi và xử lý biến chứng. Gọi 0913 176 135.',
    focusKeyword: 'găm bi Ninh Bình',
    faqs: [
      [
        'Găm bi có đau không?',
        'Thủ thuật được gây tê tại chỗ nên trong lúc làm bạn hầu như không đau. Sau khi hết thuốc tê có thể đau nhẹ, sưng vài ngày và được kiểm soát bằng thuốc theo chỉ định.',
      ],
      [
        'Găm bi có làm dương vật to hơn hay chữa xuất tinh sớm không?',
        'Không. Găm bi chỉ thay đổi bề mặt dương vật, không làm tăng kích thước và không điều trị rối loạn cương hay xuất tinh sớm. Nếu bạn gặp các vấn đề này, bác sĩ sẽ tư vấn hướng khám phù hợp.',
      ],
      [
        'Sau găm bi bao lâu thì quan hệ được?',
        'Thường cần kiêng khoảng 3–4 tuần để vết găm lành và bi ổn định. Bác sĩ sẽ kiểm tra khi tái khám và dặn thời gian cụ thể.',
      ],
      [
        'Đã găm bi ở nơi khác bị sưng, chảy dịch thì phải làm sao?',
        'Bạn nên đến khám sớm, không tự nặn hay rút bi. Bác sĩ sẽ đánh giá tình trạng viêm, điều trị và tháo bi khi cần để hạn chế tổn thương.',
      ],
      [
        'Có tháo bi ra được không?',
        'Có. Bi có thể được tháo ra bằng một thủ thuật nhỏ dưới gây tê tại chỗ khi bạn không muốn giữ nữa hoặc khi có biến chứng.',
      ],
    ],
  },

  // ───────────────────────────── 5. Thẩm mỹ cô bé ─────────────────────────────
  {
    name: 'Thẩm mỹ vùng kín',
    slug: 'tham-my-vung-kin',
    menuLabel: 'Thẩm mỹ cô bé',
    icon: 'bi-flower1',
    heroTitle: 'Thẩm mỹ vùng kín (thẩm mỹ cô bé) tại Ninh Bình – tự tin, riêng tư, an toàn',
    heroLead:
      'Môi bé dài, không đều gây vướng víu, cọ xát? Âm đạo giãn rộng sau sinh khiến bạn kém tự tin? Bác sĩ tư vấn riêng tư, thăm khám kỹ và đề xuất phương pháp phù hợp như tạo hình môi bé, thu hẹp âm đạo – thực hiện dưới gây tê, quy trình vô khuẩn.',
    coverAlt: 'Tư vấn thẩm mỹ vùng kín riêng tư tại Phòng khám Ngoại Hà Thành',
    highlights: lines(
      'Riêng tư tuyệt đối | Phòng tư vấn và thủ thuật riêng, thông tin khách hàng được bảo mật.',
      'Thăm khám trước, tư vấn thật | Chỉ đề xuất can thiệp khi thật sự phù hợp với tình trạng và mong muốn của bạn.',
      'Gây tê, nhẹ nhàng | Thực hiện dưới gây tê tại chỗ, khâu thẩm mỹ, thường về trong ngày.',
      'Đồng hành sau thủ thuật | Hướng dẫn chăm sóc, tái khám và giải đáp qua điện thoại, Zalo.',
    ),
    signs: lines(
      'Môi bé dài, chảy xệ hoặc hai bên không đều, lộ ra ngoài môi lớn',
      'Vướng víu, cọ xát khó chịu khi mặc đồ bó, đạp xe, chơi thể thao',
      'Hay viêm, ngứa do khó vệ sinh vùng môi bé',
      'Âm đạo giãn rộng, giảm cảm giác khi quan hệ sau sinh con',
      'Vùng kín kém thẩm mỹ khiến bạn mất tự tin với bạn đời',
      'Sẹo, rách tầng sinh môn sau sinh liền chưa đẹp',
    ),
    steps: lines(
      'Tư vấn riêng | Lắng nghe mong muốn, giải thích các lựa chọn, lợi ích và rủi ro.',
      'Thăm khám | Khám phụ khoa cơ bản, đánh giá tình trạng; làm xét nghiệm theo chỉ định.',
      'Lên phương án | Thống nhất kỹ thuật, kết quả mong đợi thực tế và chi phí trước khi làm.',
      'Thực hiện | Gây tê tại chỗ, thao tác trong phòng vô khuẩn, khâu bằng chỉ tự tiêu.',
      'Chăm sóc & tái khám | Hướng dẫn vệ sinh, dùng thuốc, kiêng cữ và hẹn tái khám kiểm tra.',
    ),
    content: `
<p>Chị em ở Ninh Bình quan tâm đến <strong>thẩm mỹ vùng kín</strong> thường có nhiều băn khoăn khó chia sẻ. Bài viết này giúp bạn hiểu các phương pháp phổ biến, ai phù hợp, cách chăm sóc sau thủ thuật và kết quả có thể mong đợi.</p>

<h2>Thẩm mỹ vùng kín là gì?</h2>
<p>Thẩm mỹ vùng kín (dân gian hay gọi là thẩm mỹ cô bé) là nhóm thủ thuật giúp cải thiện hình dáng và chức năng của bộ phận sinh dục ngoài và âm đạo ở nữ giới. Nhu cầu này thường xuất phát từ cảm giác khó chịu khi sinh hoạt, thay đổi sau sinh con hoặc mong muốn tự tin hơn trong đời sống vợ chồng.</p>
<p>Mỗi người có cấu trúc vùng kín khác nhau và phần lớn sự khác biệt là bình thường. Vì vậy, bác sĩ sẽ thăm khám, lắng nghe và chỉ tư vấn can thiệp khi thật sự phù hợp với tình trạng và mong muốn của bạn.</p>

<h2>Các phương pháp thường được tư vấn</h2>
<h3>Tạo hình môi bé</h3>
<p>Dành cho trường hợp môi bé dài, phì đại, chảy xệ hoặc không cân xứng gây vướng víu, cọ xát, khó vệ sinh. Bác sĩ cắt bỏ phần mô thừa và khâu thẩm mỹ để môi bé gọn gàng, cân đối hơn, hạn chế ảnh hưởng đến cảm giác.</p>
<h3>Thu hẹp âm đạo</h3>
<p>Phù hợp với phụ nữ có âm đạo giãn rộng sau sinh hoặc do tuổi tác, khiến giảm cảm giác khi quan hệ. Bác sĩ tái tạo, làm chắc lại thành âm đạo và cơ vùng tầng sinh môn. Phương pháp cụ thể được tư vấn sau khi thăm khám.</p>
<h3>Chỉnh sửa sẹo tầng sinh môn</h3>
<p>Sẹo rạch hoặc rách tầng sinh môn sau sinh liền không đẹp, gây đau khi quan hệ có thể được chỉnh sửa để vùng kín mềm mại, thẩm mỹ hơn.</p>

<h2>Ai không nên thực hiện ngay?</h2>
<ul>
  <li>Đang mang thai, đang trong thời gian hậu sản hoặc đang hành kinh.</li>
  <li>Đang viêm nhiễm phụ khoa, viêm đường tiết niệu chưa điều trị khỏi.</li>
  <li>Mắc bệnh lý nội khoa chưa ổn định như đái tháo đường kiểm soát kém, rối loạn đông máu.</li>
  <li>Có kế hoạch sinh con tự nhiên trong thời gian gần (với thu hẹp âm đạo) – nên trao đổi kỹ với bác sĩ.</li>
</ul>

<h2>Chuẩn bị trước khi thực hiện</h2>
<ul>
  <li>Chọn thời điểm đã sạch kinh vài ngày, không trùng kỳ kinh tiếp theo.</li>
  <li>Khám và điều trị dứt điểm viêm nhiễm phụ khoa (nếu có) trước khi làm.</li>
  <li>Báo bác sĩ các thuốc đang dùng, đặc biệt thuốc chống đông, aspirin; tiền sử dị ứng thuốc tê.</li>
  <li>Hạn chế hút thuốc lá, rượu bia trước và sau thủ thuật để vết thương mau lành.</li>
  <li>Sắp xếp thời gian nghỉ ngơi vài ngày đầu, tránh công việc phải ngồi lâu hoặc vận động mạnh.</li>
</ul>

<h2>Chăm sóc sau thẩm mỹ vùng kín</h2>
<ul>
  <li>Vệ sinh nhẹ nhàng bằng nước ấm hoặc dung dịch theo chỉ định, thấm khô bằng khăn sạch.</li>
  <li>Dùng thuốc đúng đơn, mặc đồ lót cotton rộng rãi, thoáng mát.</li>
  <li>Hạn chế ngồi lâu, đạp xe, vận động mạnh trong 1–2 tuần đầu.</li>
  <li>Kiêng quan hệ khoảng 4–6 tuần hoặc theo lời dặn của bác sĩ; không ngâm mình trong bồn, bể bơi.</li>
  <li>Quay lại ngay khi chảy máu nhiều, sưng đau tăng, sốt hoặc dịch có mùi hôi.</li>
</ul>

<h2>Kết quả và kỳ vọng thực tế</h2>
<p>Thẩm mỹ vùng kín giúp cải thiện hình dáng và sự thoải mái, nhưng kết quả phụ thuộc cơ địa, tình trạng ban đầu và việc chăm sóc sau thủ thuật. Bác sĩ sẽ trao đổi rõ kết quả có thể đạt được để bạn quyết định một cách thoải mái, không áp lực.</p>

<h2>Tư vấn riêng tư tại Phòng khám Ngoại Hà Thành</h2>
<p>Bạn có thể đặt lịch theo khung giờ thuận tiện (làm việc đến 22h, cả thứ 7 và chủ nhật), hoặc nhắn Zalo để được tư vấn trước. Mọi trao đổi đều được giữ kín. Tham khảo <a href="/chi-phi">bảng giá dịch vụ</a> hoặc để lại thông tin, phòng khám sẽ gọi lại.</p>
`.trim(),
    priceItems: lines(
      'Khám & tư vấn | Liên hệ | Bác sĩ tư vấn riêng, kín đáo',
      'Tạo hình môi bé | Liên hệ | Báo giá sau thăm khám',
      'Thu hẹp âm đạo | Liên hệ | Phương pháp theo tình trạng thực tế',
      'Chỉnh sửa sẹo tầng sinh môn | Liên hệ | Báo giá sau thăm khám',
    ),
    concerns: lines('Tạo hình môi bé', 'Thu hẹp âm đạo', 'Vùng kín thay đổi sau sinh', 'Chỉnh sửa sẹo tầng sinh môn'),
    schemaType: 'MedicalProcedure',
    seoTitle: 'Thẩm mỹ vùng kín (cô bé) tại Ninh Bình | Hà Thành',
    seoDescription:
      'Thẩm mỹ vùng kín tại Ninh Bình: tạo hình môi bé, thu hẹp âm đạo, chỉnh sẹo tầng sinh môn. Tư vấn riêng tư, gây tê, quy trình vô khuẩn. Gọi 0913 176 135.',
    focusKeyword: 'thẩm mỹ vùng kín Ninh Bình',
    faqs: [
      [
        'Thẩm mỹ vùng kín có đau không?',
        'Thủ thuật được thực hiện dưới gây tê nên trong lúc làm bạn hầu như không đau. Sau đó có thể đau, sưng nhẹ vài ngày và được kiểm soát bằng thuốc theo chỉ định.',
      ],
      [
        'Bao lâu sau thì sinh hoạt vợ chồng lại được?',
        'Thông thường cần kiêng khoảng 4–6 tuần để vết thương lành hẳn. Bác sĩ sẽ kiểm tra khi tái khám và dặn thời gian cụ thể cho bạn.',
      ],
      [
        'Tạo hình môi bé có ảnh hưởng cảm giác không?',
        'Khi được thực hiện đúng kỹ thuật, bác sĩ chỉ loại bỏ phần mô thừa và bảo tồn vùng nhạy cảm, nên hạn chế ảnh hưởng đến cảm giác. Bác sĩ sẽ giải thích kỹ trước khi làm.',
      ],
      [
        'Sau thu hẹp âm đạo có sinh thường được không?',
        'Sinh thường có thể làm âm đạo giãn trở lại. Nếu bạn còn dự định sinh con, hãy trao đổi với bác sĩ để chọn thời điểm và phương pháp phù hợp.',
      ],
      [
        'Thông tin của tôi có được giữ kín không?',
        'Có. Phòng khám tư vấn và thực hiện trong phòng riêng, mọi thông tin cá nhân và hình ảnh đều được bảo mật.',
      ],
    ],
  },

  // ───────────────────────────── 6. Massage trị liệu ─────────────────────────────
  {
    name: 'Massage trị liệu',
    slug: 'massage-tri-lieu',
    menuLabel: 'Massage trị liệu',
    icon: 'bi-person-arms-up',
    heroTitle: 'Massage trị liệu tại Ninh Bình – giảm đau mỏi cổ vai gáy, lưng, phục hồi vận động',
    heroLead:
      'Ngồi máy tính nhiều, mỏi cổ vai gáy, đau thắt lưng, cứng khớp sau tháo bột? Massage trị liệu theo định hướng của bác sĩ giúp giãn cơ, tăng tuần hoàn, giảm đau và hỗ trợ phục hồi vận động – kết hợp hướng dẫn bài tập và tư thế đúng tại nhà.',
    coverAlt: 'Massage trị liệu cổ vai gáy tại Phòng khám Ngoại Hà Thành',
    highlights: lines(
      'Khám trước khi trị liệu | Bác sĩ đánh giá nguyên nhân đau, loại trừ trường hợp không nên massage.',
      'Liệu trình cá nhân hóa | Kỹ thuật, vùng tác động và số buổi phù hợp với tình trạng của từng người.',
      'Kết hợp phục hồi | Massage cùng chườm ấm, kéo giãn và bài tập để duy trì hiệu quả lâu dài.',
      'Không gian sạch sẽ, riêng tư | Phòng trị liệu yên tĩnh, khăn và dụng cụ vệ sinh sạch cho từng khách.',
    ),
    signs: lines(
      'Đau mỏi, cứng cổ vai gáy sau khi ngồi máy tính, cúi điện thoại lâu',
      'Đau lưng, thắt lưng khi ngồi lâu, đứng lâu hoặc mang vác',
      'Căng cơ, chuột rút, mỏi cơ sau tập luyện thể thao',
      'Cứng khớp, yếu cơ sau tháo bột hoặc sau chấn thương',
      'Đau đầu do căng cơ vùng cổ gáy, khó ngủ, căng thẳng kéo dài',
      'Tê mỏi tay, cẳng tay do làm việc lặp đi lặp lại',
    ),
    steps: lines(
      'Khám & đánh giá | Bác sĩ hỏi bệnh, khám vùng đau, chỉ định cận lâm sàng khi cần.',
      'Lên liệu trình | Chọn kỹ thuật, vùng tác động, thời lượng và số buổi phù hợp.',
      'Trị liệu | Chườm ấm, massage giãn cơ, day ấn điểm đau, kéo giãn nhẹ nhàng.',
      'Hướng dẫn tại nhà | Bài tập kéo giãn, tư thế làm việc và sinh hoạt đúng.',
      'Đánh giá lại | Theo dõi mức độ đau, điều chỉnh liệu trình sau mỗi giai đoạn.',
    ),
    content: `
<p>Đau mỏi cổ vai gáy, đau lưng đang ảnh hưởng đến công việc và giấc ngủ của bạn? <strong>Massage trị liệu tại Ninh Bình</strong> ở Phòng khám Ngoại Hà Thành được bác sĩ định hướng, giúp giảm đau, giãn cơ và hỗ trợ phục hồi vận động an toàn.</p>

<h2>Massage trị liệu khác gì massage thư giãn?</h2>
<p>Massage thư giãn chủ yếu giúp thả lỏng, giảm căng thẳng. Massage trị liệu tập trung vào nguyên nhân gây đau: bác sĩ đánh giá tình trạng trước, sau đó áp dụng các kỹ thuật xoa bóp, day ấn, kéo giãn có mục tiêu vào nhóm cơ bị co cứng, kết hợp bài tập để cải thiện vận động và hạn chế tái phát.</p>
<p>Massage trị liệu là phương pháp hỗ trợ, không thay thế điều trị các bệnh lý cần can thiệp như thoát vị đĩa đệm nặng, gãy xương hay chèn ép thần kinh tiến triển. Vì vậy việc thăm khám trước khi trị liệu rất quan trọng.</p>

<h2>Massage trị liệu phù hợp với ai?</h2>
<ul>
  <li><strong>Dân văn phòng:</strong> đau mỏi cổ vai gáy, lưng do ngồi lâu, sai tư thế.</li>
  <li><strong>Người lao động chân tay:</strong> đau lưng, mỏi cơ do mang vác, làm việc nặng.</li>
  <li><strong>Người chơi thể thao:</strong> căng cơ, mỏi cơ, hồi phục sau tập luyện.</li>
  <li><strong>Sau chấn thương, sau tháo bột:</strong> khớp cứng, cơ yếu, cần lấy lại tầm vận động.</li>
  <li><strong>Người cao tuổi:</strong> đau nhức cơ khớp mạn tính, ngủ kém (sau khi bác sĩ đánh giá phù hợp).</li>
</ul>

<h2>Lợi ích của massage trị liệu</h2>
<ul>
  <li>Giãn cơ, giảm co cứng và các điểm đau do căng cơ.</li>
  <li>Tăng tuần hoàn máu tại chỗ, giúp mô mềm hồi phục.</li>
  <li>Cải thiện tầm vận động của cổ, vai, lưng và các khớp.</li>
  <li>Giảm căng thẳng, hỗ trợ giấc ngủ tốt hơn.</li>
  <li>Hỗ trợ quá trình phục hồi sau chấn thương và sau <a href="/dich-vu/bo-bot">bó bột</a>.</li>
</ul>

<h2>Khi nào không nên massage?</h2>
<p>Bác sĩ sẽ tạm hoãn hoặc không chỉ định massage trong các trường hợp sau:</p>
<ul>
  <li>Gãy xương chưa liền, chấn thương mới đang sưng nóng, đỏ, đau cấp.</li>
  <li>Sốt, nhiễm trùng, vết thương hở hoặc bệnh da tại vùng cần massage.</li>
  <li>Nghi ngờ huyết khối tĩnh mạch, giãn tĩnh mạch nặng.</li>
  <li>Loãng xương nặng, ung thư hoặc bệnh lý nội khoa chưa ổn định.</li>
  <li>Phụ nữ mang thai cần được bác sĩ đánh giá trước, tránh tác động vùng bụng, thắt lưng.</li>
  <li>Đau kèm tê yếu tay chân tăng dần, rối loạn đại tiểu tiện: cần khám chuyên sâu ngay.</li>
</ul>

<h2>Một buổi massage trị liệu diễn ra thế nào?</h2>
<p>Trước buổi đầu, bác sĩ hỏi bệnh và khám vùng đau để xác định nguyên nhân. Mỗi buổi thường gồm chườm ấm làm mềm cơ, massage giãn cơ, day ấn các điểm co cứng và kéo giãn nhẹ nhàng. Cuối buổi, bạn được hướng dẫn bài tập và tư thế đúng để tự thực hiện tại nhà. Số buổi trong liệu trình tùy tình trạng; bác sĩ sẽ đánh giá lại để điều chỉnh.</p>

<h2>Kết hợp massage với điều trị khác</h2>
<p>Massage phát huy hiệu quả tốt nhất khi đi cùng các biện pháp khác: chườm ấm, bài tập kéo giãn và tăng sức cơ, điều chỉnh tư thế làm việc và nghỉ ngơi hợp lý. Với các bệnh lý như thoái hóa cột sống, thoát vị đĩa đệm mức độ nhẹ hay đau sau chấn thương, massage chỉ là một phần trong phác đồ do bác sĩ xây dựng. Bác sĩ sẽ theo dõi tiến triển và chuyển hướng điều trị khi cần.</p>

<h2>Mẹo giảm đau mỏi cổ vai gáy hằng ngày</h2>
<ul>
  <li>Màn hình máy tính ngang tầm mắt, lưng tựa ghế, hai chân chạm sàn.</li>
  <li>Cứ 45–60 phút đứng dậy vận động, xoay cổ, vai nhẹ nhàng.</li>
  <li>Hạn chế cúi đầu xem điện thoại lâu; chọn gối có độ cao vừa phải.</li>
  <li>Tập các bài kéo giãn cổ vai, bơi lội hoặc yoga nhẹ đều đặn.</li>
</ul>
<p>Nếu tê bì ngón tay kèm đau cổ tay, bạn có thể đang mắc <a href="/dich-vu/hoi-chung-ong-co-tay">hội chứng ống cổ tay</a> – nên đi khám để được điều trị đúng.</p>
`.trim(),
    priceItems: lines(
      'Massage trị liệu cổ vai gáy | Liên hệ | Thời gian mỗi buổi theo tư vấn',
      'Massage trị liệu lưng – thắt lưng | Liên hệ | Kết hợp chườm ấm, kéo giãn',
      'Liệu trình phục hồi sau chấn thương, sau tháo bột | Liên hệ | Theo chỉ định của bác sĩ',
      'Gói nhiều buổi | Liên hệ | Ưu đãi khi theo liệu trình',
    ),
    concerns: lines('Đau mỏi cổ vai gáy', 'Đau lưng, thắt lưng', 'Phục hồi sau chấn thương, tháo bột', 'Căng cơ, mỏi cơ kéo dài'),
    schemaType: 'MedicalTherapy',
    seoTitle: 'Massage trị liệu cổ vai gáy tại Ninh Bình | Hà Thành',
    seoDescription:
      'Massage trị liệu tại Ninh Bình giảm đau cổ vai gáy, thắt lưng, phục hồi sau chấn thương, sau tháo bột. Bác sĩ khám trước, liệu trình riêng. Gọi 0913 176 135.',
    focusKeyword: 'massage trị liệu Ninh Bình',
    faqs: [
      [
        'Massage trị liệu bao nhiêu buổi thì đỡ?',
        'Tùy nguyên nhân và mức độ đau. Nhiều người thấy dễ chịu hơn sau vài buổi đầu; bác sĩ sẽ đánh giá lại sau mỗi giai đoạn để điều chỉnh số buổi phù hợp.',
      ],
      [
        'Massage trị liệu có đau không?',
        'Một số điểm co cứng có thể hơi ê khi day ấn, nhưng lực tác động luôn được điều chỉnh theo cảm nhận của bạn. Hãy báo ngay nếu thấy quá đau hoặc khó chịu.',
      ],
      [
        'Mới tháo bột có massage được không?',
        'Được, khi bác sĩ xác nhận xương đã liền vững. Massage kết hợp bài tập giúp giảm cứng khớp, lấy lại sức cơ và tầm vận động nhanh hơn.',
      ],
      [
        'Trường hợp nào không nên massage?',
        'Không nên massage khi có gãy xương chưa liền, chấn thương mới đang sưng nóng, sốt, nhiễm trùng da, nghi huyết khối tĩnh mạch hoặc bệnh lý chưa ổn định. Bác sĩ sẽ khám để quyết định.',
      ],
      [
        'Phụ nữ mang thai có massage trị liệu được không?',
        'Cần được bác sĩ đánh giá trước. Nếu phù hợp, chỉ áp dụng kỹ thuật nhẹ nhàng ở vùng cổ vai, tránh vùng bụng và thắt lưng.',
      ],
    ],
  },
];

/** Câu hỏi mẫu của landing cũ thuộc dịch vụ cắt bao quy đầu (câu "bảo mật" để làm câu hỏi chung) */
export const CIRCUMCISION_FAQ_QUESTIONS = [
  'Cắt bao quy đầu có đau không?',
  'Thủ thuật mất bao lâu, có phải nằm viện không?',
  'Bao lâu thì vết thương lành?',
  'Bao lâu thì có thể quan hệ trở lại?',
  'Cắt bao quy đầu có ảnh hưởng chức năng sinh lý không?',
  'Độ tuổi nào nên cắt bao quy đầu?',
  'Chi phí cắt bao quy đầu là bao nhiêu?',
];

/** Câu hỏi cắt bao quy đầu vẫn nổi bật ở trang chủ sau khi trang chủ thành trang chung của phòng khám */
export const CIRCUMCISION_FEATURED = ['Cắt bao quy đầu có đau không?', 'Chi phí cắt bao quy đầu là bao nhiêu?'];
