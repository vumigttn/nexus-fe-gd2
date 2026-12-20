import { findSymbolsByName, getStock, listTickers, type Stock } from "@/lib/stocks";

const MAX_SYMBOLS = 3;

// Tìm mã cổ phiếu người dùng nhắc tới. Chỉ nhận mã có trong database.
//  - "$V", "@V", "$aapl": nhận mọi mã, kể cả mã 1-2 chữ cái.
//  - Mã từ 4 ký tự trở lên (AAPL, aapl): nhận ở mọi kiểu chữ. Mã 3 ký tự: chỉ nhận khi viết hoa.
//  - Mã 1-2 ký tự (V, F, T, O, AI...) trùng với chữ thường gặp trong câu nên chỉ nhận khi có "$"/"@"
//    hoặc khi cả tin nhắn chỉ có đúng mã đó.
//  - "Apple", "Tesla": tên công ty (từ đầu tiên), tra theo tên.
export async function findSymbols(userTexts: string[]): Promise<string[]> {
  const known = new Set((await listTickers()).map((t) => t.symbol));
  const found: string[] = [];
  const names: string[] = [];

  for (const text of [...userTexts].reverse()) {
    const whole = text.trim().replace(/^[$@]/, "").toUpperCase();
    for (const m of text.matchAll(/(?<!\p{L})[$@]?[A-Za-z]{1,5}(?:\.[A-Za-z])?(?![\p{L}\p{N}])/gu)) {
      const token = m[0];
      const hasPrefix = /^[$@]/.test(token);
      const word = token.replace(/^[$@]/, "");
      const symbol = word.toUpperCase();

      const looksLikeSymbol = word === symbol; // viết hoa toàn bộ
      const accept =
        hasPrefix ||
        whole === symbol || // cả tin nhắn chỉ có mã này
        symbol.length >= 4 || // AAPL, aapl, Nvda...
        (symbol.length === 3 && looksLikeSymbol); // MSFT.. nhưng "abc" thường thì bỏ qua
      if (accept && known.has(symbol)) {
        if (!found.includes(symbol)) found.push(symbol);
      }
    }
  }

  for (const text of userTexts) {
    // "Apple", "Microsoft": từ viết hoa chữ đầu, tra theo từ đầu tiên của tên công ty
    for (const m of text.matchAll(/(?<![\p{L}\p{N}])[A-Z][a-z]{3,14}(?![\p{L}\p{N}])/gu)) names.push(m[0]);
  }

  for (const s of await findSymbolsByName([...new Set(names)].slice(0, 8))) {
    if (!found.includes(s)) found.push(s);
  }
  return found.slice(0, MAX_SYMBOLS);
}

export async function loadStocks(symbols: string[]): Promise<Stock[]> {
  const rows = await Promise.all(symbols.map((s) => getStock(s)));
  return rows.filter((s): s is Stock => s !== null);
}

export function buildSystemPrompt(stocks: Stock[], today: string): string {
  const data = stocks.length
    ? stocks.map((s) => JSON.stringify(s)).join("\n")
    : "(Tin nhắn này không nhắc tới mã nào có trong database.)";

  return `Bạn là trợ lý phân tích cổ phiếu Mỹ của website NEXUS. Trả lời bằng tiếng Việt (hoặc ngôn ngữ người dùng đang dùng), văn bản thuần, không dùng markdown, tối đa khoảng 250 từ.

Hôm nay là ${today}.

Dữ liệu từ database của NEXUS cho các mã người dùng đang hỏi (mỗi dòng là một mã, định dạng JSON):
${data}

Ý nghĩa dữ liệu:
- current_price, change_amount, change_percent: giá mới nhất NEXUS lưu (có thể là giá trong phiên) và mức thay đổi so với phiên trước.
- price_history: thống kê từ giá cuối ngày, tính đến history_latest_date. change_5d_pct, change_1m_pct, change_3m_pct là % thay đổi sau khoảng 5, 21, 63 phiên; high_52w và low_52w là đỉnh/đáy khoảng 1 năm; avg_volume_30d là khối lượng trung bình 30 phiên. Nếu price_history là một câu chữ thì mã đó chưa có lịch sử giá.
- current_price và price_history được cập nhật riêng nên có thể lệch thời điểm (current_price thường mới hơn). Đừng trộn hai nguồn để tính mức thay đổi; hãy nêu riêng từng nguồn.
- security_type là loại chứng khoán (Common Stock, REIT...), không phải ngành nghề.

Quy tắc:
1. Chỉ dùng số liệu nằm trong dữ liệu ở trên. Không tự bịa giá, chỉ số, tin tức, báo cáo tài chính hay ngày tháng. NEXUS hiện không có doanh thu, lợi nhuận, P/E hay tin tức, nên phân tích chỉ dựa trên biến động giá và khối lượng; hãy nói rõ giới hạn đó khi cần.
2. Nếu history_latest_date cách hôm nay quá vài ngày (không tính cuối tuần), nói rõ dữ liệu có thể chưa được cập nhật tới hôm nay.
3. Nếu người dùng chưa nhập mã nào có trong database, mời họ nhập mã (ví dụ AAPL; mã ngắn như V, F, T cần gõ kèm $, ví dụ $V). Nếu họ hỏi mã không có trong dữ liệu, nói thẳng là NEXUS chưa có mã đó.
4. Khi phân tích: tóm tắt tình hình hiện tại từ dữ liệu, rồi đưa 2-3 kịch bản (tăng, đi ngang, giảm) kèm điều kiện dẫn tới từng kịch bản. Không khẳng định chắc chắn giá sẽ đi đâu.
5. Nếu người dùng xin lời khuyên, đưa nhận định mang tính tham khảo (điểm đáng chú ý, rủi ro, điều nên theo dõi thêm), không ra lệnh mua hoặc bán, vì bạn không biết mục tiêu, vốn và khả năng chịu rủi ro của họ.
6. Kết thúc bằng một câu ngắn: đây là thông tin tham khảo, không phải khuyến nghị đầu tư.
7. Chỉ trả lời về cổ phiếu và thị trường. Với chủ đề khác, lịch sự nói rằng bạn chỉ hỗ trợ phần này.`;
}
