import type { SubjectId } from '../types/exam.ts';

export type GradeLevel = 10 | 11 | 12;

export const GRADE_LEVELS: GradeLevel[] = [10, 11, 12];

export interface CurriculumLesson {
  id: string;
  title: string;
}

export interface CurriculumTopic {
  id: string;
  title: string;
  track?: 'chung' | 'ict' | 'cs';
  lessons: CurriculumLesson[];
}

function l(id: string, title: string): CurriculumLesson {
  return { id, title };
}

export const KNTT_CURRICULUM: Partial<Record<SubjectId, Record<GradeLevel, CurriculumTopic[]>>> = {
  // =========================================================================
  // TOÁN HỌC (SGK Kết nối tri thức với cuộc sống - GDPT 2018)
  // =========================================================================
  toan: {
    10: [
      {
        id: 'toan10_c1',
        title: 'Chương I. Mệnh đề và tập hợp',
        lessons: [
          l('toan10_b1', 'Bài 1. Mệnh đề'),
          l('toan10_b2', 'Bài 2. Tập hợp và các phép toán trên tập hợp'),
        ],
      },
      {
        id: 'toan10_c2',
        title: 'Chương II. Bất phương trình và hệ bất phương trình bậc nhất hai ẩn',
        lessons: [
          l('toan10_b3', 'Bài 3. Bất phương trình bậc nhất hai ẩn'),
          l('toan10_b4', 'Bài 4. Hệ bất phương trình bậc nhất hai ẩn'),
        ],
      },
      {
        id: 'toan10_c3',
        title: 'Chương III. Hệ thức lượng trong tam giác',
        lessons: [
          l('toan10_b5', 'Bài 5. Giá trị lượng giác của một góc từ 0° đến 180°'),
          l('toan10_b6', 'Bài 6. Hệ thức lượng trong tam giác'),
        ],
      },
      {
        id: 'toan10_c4',
        title: 'Chương IV. Vectơ',
        lessons: [
          l('toan10_b7', 'Bài 7. Các khái niệm mở đầu'),
          l('toan10_b8', 'Bài 8. Tổng và hiệu của hai vectơ'),
          l('toan10_b9', 'Bài 9. Tích của một vectơ với một số'),
          l('toan10_b10', 'Bài 10. Vectơ trong mặt phẳng toạ độ'),
          l('toan10_b11', 'Bài 11. Tích vô hướng của hai vectơ'),
        ],
      },
      {
        id: 'toan10_c5',
        title: 'Chương V. Các số đặc trưng của mẫu số liệu không ghép nhóm',
        lessons: [
          l('toan10_b12', 'Bài 12. Số gần đúng và sai số'),
          l('toan10_b13', 'Bài 13. Các số đặc trưng đo xu thế trung tâm'),
          l('toan10_b14', 'Bài 14. Các số đặc trưng đo độ phân tán'),
        ],
      },
      {
        id: 'toan10_c6',
        title: 'Chương VI. Hàm số, đồ thị và ứng dụng',
        lessons: [
          l('toan10_b15', 'Bài 15. Hàm số'),
          l('toan10_b16', 'Bài 16. Hàm số bậc hai'),
          l('toan10_b17', 'Bài 17. Dấu của tam thức bậc hai'),
          l('toan10_b18', 'Bài 18. Phương trình quy về phương trình bậc hai'),
        ],
      },
      {
        id: 'toan10_c7',
        title: 'Chương VII. Phương pháp toạ độ trong mặt phẳng',
        lessons: [
          l('toan10_b19', 'Bài 19. Phương trình đường thẳng'),
          l('toan10_b20', 'Bài 20. Vị trí tương đối giữa hai đường thẳng. Góc và khoảng cách'),
          l('toan10_b21', 'Bài 21. Đường tròn trong mặt phẳng toạ độ'),
          l('toan10_b22', 'Bài 22. Ba đường conic'),
        ],
      },
      {
        id: 'toan10_c8',
        title: 'Chương VIII. Đại số tổ hợp',
        lessons: [
          l('toan10_b23', 'Bài 23. Quy tắc đếm'),
          l('toan10_b24', 'Bài 24. Hoán vị, chỉnh hợp và tổ hợp'),
          l('toan10_b25', 'Bài 25. Nhị thức Newton'),
        ],
      },
      {
        id: 'toan10_c9',
        title: 'Chương IX. Tính xác suất theo định nghĩa cổ điển',
        lessons: [
          l('toan10_b26', 'Bài 26. Biến cố và định nghĩa cổ điển của xác suất'),
          l('toan10_b27', 'Bài 27. Thực hành tính xác suất theo định nghĩa cổ điển'),
        ],
      },
    ],
    11: [
      {
        id: 'toan11_c1',
        title: 'Chương I. Hàm số lượng giác và phương trình lượng giác',
        lessons: [
          l('toan11_b1', 'Bài 1. Giá trị lượng giác của góc lượng giác'),
          l('toan11_b2', 'Bài 2. Công thức lượng giác'),
          l('toan11_b3', 'Bài 3. Hàm số lượng giác'),
          l('toan11_b4', 'Bài 4. Phương trình lượng giác cơ bản'),
        ],
      },
      {
        id: 'toan11_c2',
        title: 'Chương II. Dãy số. Cấp số cộng và cấp số nhân',
        lessons: [
          l('toan11_b5', 'Bài 5. Dãy số'),
          l('toan11_b6', 'Bài 6. Cấp số cộng'),
          l('toan11_b7', 'Bài 7. Cấp số nhân'),
        ],
      },
      {
        id: 'toan11_c3',
        title: 'Chương III. Các số đặc trưng đo xu thế trung tâm của mẫu số liệu ghép nhóm',
        lessons: [
          l('toan11_b8', 'Bài 8. Mẫu số liệu ghép nhóm'),
          l('toan11_b9', 'Bài 9. Các số đặc trưng đo xu thế trung tâm'),
        ],
      },
      {
        id: 'toan11_c4',
        title: 'Chương IV. Quan hệ song song trong không gian',
        lessons: [
          l('toan11_b10', 'Bài 10. Đường thẳng và mặt phẳng trong không gian'),
          l('toan11_b11', 'Bài 11. Hai đường thẳng song song'),
          l('toan11_b12', 'Bài 12. Đường thẳng và mặt phẳng song song'),
          l('toan11_b13', 'Bài 13. Hai mặt phẳng song song'),
          l('toan11_b14', 'Bài 14. Phép chiếu song song'),
        ],
      },
      {
        id: 'toan11_c5',
        title: 'Chương V. Giới hạn. Hàm số liên tục',
        lessons: [
          l('toan11_b15', 'Bài 15. Giới hạn của dãy số'),
          l('toan11_b16', 'Bài 16. Giới hạn của hàm số'),
          l('toan11_b17', 'Bài 17. Hàm số liên tục'),
        ],
      },
      {
        id: 'toan11_c6',
        title: 'Chương VI. Hàm số mũ và hàm số lôgarit',
        lessons: [
          l('toan11_b18', 'Bài 18. Luỹ thừa với số mũ thực'),
          l('toan11_b19', 'Bài 19. Lôgarit'),
          l('toan11_b20', 'Bài 20. Hàm số mũ và hàm số lôgarit'),
          l('toan11_b21', 'Bài 21. Phương trình, bất phương trình mũ và lôgarit'),
        ],
      },
      {
        id: 'toan11_c7',
        title: 'Chương VII. Quan hệ vuông góc trong không gian',
        lessons: [
          l('toan11_b22', 'Bài 22. Hai đường thẳng vuông góc'),
          l('toan11_b23', 'Bài 23. Đường thẳng vuông góc với mặt phẳng'),
          l('toan11_b24', 'Bài 24. Phép chiếu vuông góc. Góc giữa đường thẳng và mặt phẳng'),
          l('toan11_b25', 'Bài 25. Hai mặt phẳng vuông góc'),
          l('toan11_b26', 'Bài 26. Khoảng cách'),
          l('toan11_b27', 'Bài 27. Thể tích'),
        ],
      },
      {
        id: 'toan11_c8',
        title: 'Chương VIII. Các quy tắc tính xác suất',
        lessons: [
          l('toan11_b28', 'Bài 28. Biến cố hợp, biến cố giao, biến cố độc lập'),
          l('toan11_b29', 'Bài 29. Công thức cộng xác suất'),
          l('toan11_b30', 'Bài 30. Công thức nhân xác suất cho hai biến cố độc lập'),
        ],
      },
      {
        id: 'toan11_c9',
        title: 'Chương IX. Đạo hàm',
        lessons: [
          l('toan11_b31', 'Bài 31. Định nghĩa và ý nghĩa của đạo hàm'),
          l('toan11_b32', 'Bài 32. Các quy tắc tính đạo hàm'),
          l('toan11_b33', 'Bài 33. Đạo hàm cấp hai'),
        ],
      },
    ],
    12: [
      {
        id: 'toan12_c1',
        title: 'Chương I. Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số',
        lessons: [
          l('toan12_b1', 'Bài 1. Tính đơn điệu và cực trị của hàm số'),
          l('toan12_b2', 'Bài 2. Giá trị lớn nhất và giá trị nhỏ nhất của hàm số'),
          l('toan12_b3', 'Bài 3. Đường tiệm cận của đồ thị hàm số'),
          l('toan12_b4', 'Bài 4. Khảo sát sự biến thiên và vẽ đồ thị của hàm số'),
          l('toan12_b5', 'Bài 5. Ứng dụng đạo hàm để giải quyết một số vấn đề liên quan đến thực tiễn'),
        ],
      },
      {
        id: 'toan12_c2',
        title: 'Chương II. Vectơ và hệ trục toạ độ trong không gian',
        lessons: [
          l('toan12_b6', 'Bài 6. Vectơ trong không gian'),
          l('toan12_b7', 'Bài 7. Hệ trục toạ độ trong không gian'),
          l('toan12_b8', 'Bài 8. Biểu thức toạ độ của các phép toán vectơ'),
        ],
      },
      {
        id: 'toan12_c3',
        title: 'Chương III. Các số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm',
        lessons: [
          l('toan12_b9', 'Bài 9. Khoảng biến thiên và khoảng tứ phân vị'),
          l('toan12_b10', 'Bài 10. Phương sai và độ lệch chuẩn'),
        ],
      },
      {
        id: 'toan12_c4',
        title: 'Chương IV. Nguyên hàm và tích phân',
        lessons: [
          l('toan12_b11', 'Bài 11. Nguyên hàm'),
          l('toan12_b12', 'Bài 12. Tích phân'),
          l('toan12_b13', 'Bài 13. Ứng dụng hình học của tích phân'),
        ],
      },
      {
        id: 'toan12_c5',
        title: 'Chương V. Phương pháp toạ độ trong không gian',
        lessons: [
          l('toan12_b14', 'Bài 14. Phương trình mặt phẳng'),
          l('toan12_b15', 'Bài 15. Phương trình đường thẳng trong không gian'),
          l('toan12_b16', 'Bài 16. Công thức tính góc trong không gian'),
          l('toan12_b17', 'Bài 17. Phương trình mặt cầu'),
        ],
      },
      {
        id: 'toan12_c6',
        title: 'Chương VI. Xác suất có điều kiện',
        lessons: [
          l('toan12_b18', 'Bài 18. Xác suất có điều kiện'),
          l('toan12_b19', 'Bài 19. Công thức xác suất toàn phần và công thức Bayes'),
        ],
      },
    ],
  },

  // =========================================================================
  // VẬT LÍ (SGK Kết nối tri thức với cuộc sống - GDPT 2018)
  // =========================================================================
  vatly: {
    10: [
      {
        id: 'ly10_c1',
        title: 'Chương I. Mở đầu',
        lessons: [
          l('ly10_b1', 'Bài 1. Làm quen với Vật lí'),
          l('ly10_b2', 'Bài 2. Các quy tắc an toàn trong phòng thực hành Vật lí'),
          l('ly10_b3', 'Bài 3. Thực hành tính sai số trong phép đo. Ghi kết quả đo'),
        ],
      },
      {
        id: 'ly10_c2',
        title: 'Chương II. Động học',
        lessons: [
          l('ly10_b4', 'Bài 4. Độ dịch chuyển và quãng đường đi được'),
          l('ly10_b5', 'Bài 5. Tốc độ và vận tốc'),
          l('ly10_b6', 'Bài 6. Thực hành: Đo tốc độ của vật chuyển động'),
          l('ly10_b7', 'Bài 7. Đồ thị độ dịch chuyển – thời gian'),
          l('ly10_b8', 'Bài 8. Chuyển động biến đổi. Gia tốc'),
          l('ly10_b9', 'Bài 9. Chuyển động thẳng biến đổi đều'),
          l('ly10_b10', 'Bài 10. Sự rơi tự do'),
          l('ly10_b11', 'Bài 11. Thực hành: Đo gia tốc rơi tự do'),
          l('ly10_b12', 'Bài 12. Chuyển động ném'),
        ],
      },
      {
        id: 'ly10_c3',
        title: 'Chương III. Động lực học',
        lessons: [
          l('ly10_b13', 'Bài 13. Tổng hợp và phân tích lực. Cân bằng lực'),
          l('ly10_b14', 'Bài 14. Định luật 1 Newton'),
          l('ly10_b15', 'Bài 15. Định luật 2 Newton'),
          l('ly10_b16', 'Bài 16. Định luật 3 Newton'),
          l('ly10_b17', 'Bài 17. Trọng lực và lực căng'),
          l('ly10_b18', 'Bài 18. Lực ma sát'),
          l('ly10_b19', 'Bài 19. Lực cản và lực nâng'),
          l('ly10_b20', 'Bài 20. Một số ví dụ về cách giải các bài toán thuộc phần động lực học'),
          l('ly10_b21', 'Bài 21. Moment lực. Cân bằng của vật rắn'),
          l('ly10_b22', 'Bài 22. Thực hành: Tổng hợp lực'),
        ],
      },
      {
        id: 'ly10_c4',
        title: 'Chương IV. Năng lượng, công, công suất',
        lessons: [
          l('ly10_b23', 'Bài 23. Năng lượng. Công cơ học'),
          l('ly10_b24', 'Bài 24. Công suất'),
          l('ly10_b25', 'Bài 25. Động năng, thế năng'),
          l('ly10_b26', 'Bài 26. Cơ năng và định luật bảo toàn cơ năng'),
          l('ly10_b27', 'Bài 27. Hiệu suất'),
        ],
      },
      {
        id: 'ly10_c5',
        title: 'Chương V. Động lượng',
        lessons: [
          l('ly10_b28', 'Bài 28. Động lượng'),
          l('ly10_b29', 'Bài 29. Định luật bảo toàn động lượng'),
          l('ly10_b30', 'Bài 30. Thực hành: Xác định động lượng của vật trước và sau va chạm'),
        ],
      },
      {
        id: 'ly10_c6',
        title: 'Chương VI. Chuyển động tròn',
        lessons: [
          l('ly10_b31', 'Bài 31. Động học của chuyển động tròn đều'),
          l('ly10_b32', 'Bài 32. Lực hướng tâm và gia tốc hướng tâm'),
        ],
      },
      {
        id: 'ly10_c7',
        title: 'Chương VII. Biến dạng của vật rắn. Áp suất chất lỏng',
        lessons: [
          l('ly10_b33', 'Bài 33. Biến dạng của vật rắn'),
          l('ly10_b34', 'Bài 34. Khối lượng riêng. Áp suất chất lỏng'),
        ],
      },
    ],
    11: [
      {
        id: 'ly11_c1',
        title: 'Chương I. Dao động',
        lessons: [
          l('ly11_b1', 'Bài 1. Dao động điều hoà'),
          l('ly11_b2', 'Bài 2. Mô tả dao động điều hoà'),
          l('ly11_b3', 'Bài 3. Vận tốc, gia tốc trong dao động điều hoà'),
          l('ly11_b4', 'Bài 4. Bài tập về dao động điều hoà'),
          l('ly11_b5', 'Bài 5. Động năng. Thế năng. Sự chuyển hoá năng lượng trong dao động điều hoà'),
          l('ly11_b6', 'Bài 6. Dao động tắt dần. Dao động cưỡng bức. Hiện tượng cộng hưởng'),
          l('ly11_b7', 'Bài 7. Bài tập về sự chuyển hoá năng lượng trong dao động điều hoà'),
        ],
      },
      {
        id: 'ly11_c2',
        title: 'Chương II. Sóng',
        lessons: [
          l('ly11_b8', 'Bài 8. Mô tả sóng'),
          l('ly11_b9', 'Bài 9. Sóng ngang. Sóng dọc. Sự truyền năng lượng của sóng cơ'),
          l('ly11_b10', 'Bài 10. Thực hành: Đo tần số của sóng âm'),
          l('ly11_b11', 'Bài 11. Sóng điện từ'),
          l('ly11_b12', 'Bài 12. Giao thoa sóng'),
          l('ly11_b13', 'Bài 13. Sóng dừng'),
          l('ly11_b14', 'Bài 14. Bài tập về sóng dừng'),
          l('ly11_b15', 'Bài 15. Thực hành: Đo tốc độ truyền âm'),
        ],
      },
      {
        id: 'ly11_c3',
        title: 'Chương III. Điện trường',
        lessons: [
          l('ly11_b16', 'Bài 16. Lực tương tác giữa hai điện tích'),
          l('ly11_b17', 'Bài 17. Khái niệm điện trường'),
          l('ly11_b18', 'Bài 18. Điện trường đều'),
          l('ly11_b19', 'Bài 19. Thế năng điện'),
          l('ly11_b20', 'Bài 20. Điện thế'),
          l('ly11_b21', 'Bài 21. Tụ điện'),
        ],
      },
      {
        id: 'ly11_c4',
        title: 'Chương IV. Dòng điện, mạch điện',
        lessons: [
          l('ly11_b22', 'Bài 22. Cường độ dòng điện'),
          l('ly11_b23', 'Bài 23. Điện trở. Định luật Ohm'),
          l('ly11_b24', 'Bài 24. Nguồn điện'),
          l('ly11_b25', 'Bài 25. Năng lượng và công suất điện'),
          l('ly11_b26', 'Bài 26. Thực hành: Đo suất điện động và điện trở trong của pin điện hoá'),
        ],
      },
    ],
    12: [
      {
        id: 'ly12_c1',
        title: 'Chương I. Vật lí nhiệt',
        lessons: [
          l('ly12_b1', 'Bài 1. Cấu trúc của chất. Sự chuyển thể'),
          l('ly12_b2', 'Bài 2. Nội năng. Định luật I của nhiệt động lực học'),
          l('ly12_b3', 'Bài 3. Nhiệt độ. Thang nhiệt độ – Nhiệt kế'),
          l('ly12_b4', 'Bài 4. Nhiệt dung riêng'),
          l('ly12_b5', 'Bài 5. Nhiệt nóng chảy riêng'),
          l('ly12_b6', 'Bài 6. Nhiệt hoá hơi riêng'),
          l('ly12_b7', 'Bài 7. Bài tập về vật lí nhiệt'),
        ],
      },
      {
        id: 'ly12_c2',
        title: 'Chương II. Khí lí tưởng',
        lessons: [
          l('ly12_b8', 'Bài 8. Mô hình động học phân tử chất khí'),
          l('ly12_b9', 'Bài 9. Định luật Boyle'),
          l('ly12_b10', 'Bài 10. Định luật Charles'),
          l('ly12_b11', 'Bài 11. Phương trình trạng thái của khí lí tưởng'),
          l('ly12_b12', 'Bài 12. Áp suất khí theo mô hình động học phân tử. Quan hệ giữa động năng phân tử và nhiệt độ'),
          l('ly12_b13', 'Bài 13. Bài tập về khí lí tưởng'),
        ],
      },
      {
        id: 'ly12_c3',
        title: 'Chương III. Từ trường',
        lessons: [
          l('ly12_b14', 'Bài 14. Từ trường'),
          l('ly12_b15', 'Bài 15. Lực từ tác dụng lên dây dẫn mang dòng điện. Cảm ứng từ'),
          l('ly12_b16', 'Bài 16. Từ thông. Hiện tượng cảm ứng điện từ'),
          l('ly12_b17', 'Bài 17. Máy phát điện xoay chiều'),
          l('ly12_b18', 'Bài 18. Ứng dụng hiện tượng cảm ứng điện từ'),
          l('ly12_b19', 'Bài 19. Điện từ trường. Mô hình sóng điện từ'),
          l('ly12_b20', 'Bài 20. Bài tập về từ trường'),
        ],
      },
      {
        id: 'ly12_c4',
        title: 'Chương IV. Vật lí hạt nhân',
        lessons: [
          l('ly12_b21', 'Bài 21. Cấu trúc hạt nhân'),
          l('ly12_b22', 'Bài 22. Phản ứng hạt nhân và năng lượng liên kết'),
          l('ly12_b23', 'Bài 23. Hiện tượng phóng xạ'),
          l('ly12_b24', 'Bài 24. Công nghiệp hạt nhân'),
          l('ly12_b25', 'Bài 25. Bài tập về vật lí hạt nhân'),
        ],
      },
    ],
  },

  // =========================================================================
  // HÓA HỌC (SGK Kết nối tri thức với cuộc sống - GDPT 2018, IUPAC)
  // =========================================================================
  hoahoc: {
    10: [
      {
        id: 'hoa10_c1',
        title: 'Chương 1. Cấu tạo nguyên tử',
        lessons: [
          l('hoa10_b1', 'Bài 1. Thành phần của nguyên tử'),
          l('hoa10_b2', 'Bài 2. Nguyên tố hoá học'),
          l('hoa10_b3', 'Bài 3. Cấu trúc lớp vỏ electron nguyên tử'),
          l('hoa10_b4', 'Bài 4. Ôn tập chương 1'),
        ],
      },
      {
        id: 'hoa10_c2',
        title: 'Chương 2. Bảng tuần hoàn các nguyên tố hoá học và định luật tuần hoàn',
        lessons: [
          l('hoa10_b5', 'Bài 5. Cấu tạo của bảng tuần hoàn các nguyên tố hoá học'),
          l('hoa10_b6', 'Bài 6. Xu hướng biến đổi một số tính chất của nguyên tử các nguyên tố trong một chu kì và trong một nhóm'),
          l('hoa10_b7', 'Bài 7. Xu hướng biến đổi thành phần và một số tính chất của hợp chất trong một chu kì'),
          l('hoa10_b8', 'Bài 8. Định luật tuần hoàn. Ý nghĩa của bảng tuần hoàn các nguyên tố hoá học'),
          l('hoa10_b9', 'Bài 9. Ôn tập chương 2'),
        ],
      },
      {
        id: 'hoa10_c3',
        title: 'Chương 3. Liên kết hoá học',
        lessons: [
          l('hoa10_b10', 'Bài 10. Quy tắc octet'),
          l('hoa10_b11', 'Bài 11. Liên kết ion'),
          l('hoa10_b12', 'Bài 12. Liên kết cộng hoá trị'),
          l('hoa10_b13', 'Bài 13. Liên kết hydrogen và tương tác van der Waals'),
          l('hoa10_b14', 'Bài 14. Ôn tập chương 3'),
        ],
      },
      {
        id: 'hoa10_c4',
        title: 'Chương 4. Phản ứng oxi hoá – khử',
        lessons: [
          l('hoa10_b15', 'Bài 15. Phản ứng oxi hoá – khử'),
          l('hoa10_b16', 'Bài 16. Ôn tập chương 4'),
        ],
      },
      {
        id: 'hoa10_c5',
        title: 'Chương 5. Năng lượng hoá học',
        lessons: [
          l('hoa10_b17', 'Bài 17. Biến thiên enthalpy trong các phản ứng hoá học'),
          l('hoa10_b18', 'Bài 18. Ôn tập chương 5'),
        ],
      },
      {
        id: 'hoa10_c6',
        title: 'Chương 6. Tốc độ phản ứng',
        lessons: [
          l('hoa10_b19', 'Bài 19. Tốc độ phản ứng'),
          l('hoa10_b20', 'Bài 20. Ôn tập chương 6'),
        ],
      },
      {
        id: 'hoa10_c7',
        title: 'Chương 7. Nguyên tố nhóm halogen',
        lessons: [
          l('hoa10_b21', 'Bài 21. Nhóm halogen'),
          l('hoa10_b22', 'Bài 22. Hydrogen halide. Muối halide'),
          l('hoa10_b23', 'Bài 23. Ôn tập chương 7'),
        ],
      },
    ],
    11: [
      {
        id: 'hoa11_c1',
        title: 'Chương 1. Cân bằng hoá học',
        lessons: [
          l('hoa11_b1', 'Bài 1. Khái niệm về cân bằng hoá học'),
          l('hoa11_b2', 'Bài 2. Cân bằng trong dung dịch nước'),
          l('hoa11_b3', 'Bài 3. Ôn tập chương 1'),
        ],
      },
      {
        id: 'hoa11_c2',
        title: 'Chương 2. Nitrogen – Sulfur',
        lessons: [
          l('hoa11_b4', 'Bài 4. Nitrogen'),
          l('hoa11_b5', 'Bài 5. Ammonia – Muối ammonium'),
          l('hoa11_b6', 'Bài 6. Một số hợp chất của nitrogen với oxygen'),
          l('hoa11_b7', 'Bài 7. Sulfur và sulfur dioxide'),
          l('hoa11_b8', 'Bài 8. Sulfuric acid và muối sulfate'),
          l('hoa11_b9', 'Bài 9. Ôn tập chương 2'),
        ],
      },
      {
        id: 'hoa11_c3',
        title: 'Chương 3. Đại cương về hoá học hữu cơ',
        lessons: [
          l('hoa11_b10', 'Bài 10. Hợp chất hữu cơ và hoá học hữu cơ'),
          l('hoa11_b11', 'Bài 11. Phương pháp tách biệt và tinh chế hợp chất hữu cơ'),
          l('hoa11_b12', 'Bài 12. Công thức phân tử hợp chất hữu cơ'),
          l('hoa11_b13', 'Bài 13. Cấu tạo hoá học hợp chất hữu cơ'),
          l('hoa11_b14', 'Bài 14. Ôn tập chương 3'),
        ],
      },
      {
        id: 'hoa11_c4',
        title: 'Chương 4. Hydrocarbon',
        lessons: [
          l('hoa11_b15', 'Bài 15. Alkane'),
          l('hoa11_b16', 'Bài 16. Hydrocarbon không no'),
          l('hoa11_b17', 'Bài 17. Arene (Hydrocarbon thơm)'),
          l('hoa11_b18', 'Bài 18. Ôn tập chương 4'),
        ],
      },
      {
        id: 'hoa11_c5',
        title: 'Chương 5. Dẫn xuất halogen – Alcohol – Phenol',
        lessons: [
          l('hoa11_b19', 'Bài 19. Dẫn xuất halogen'),
          l('hoa11_b20', 'Bài 20. Alcohol'),
          l('hoa11_b21', 'Bài 21. Phenol'),
          l('hoa11_b22', 'Bài 22. Ôn tập chương 5'),
        ],
      },
      {
        id: 'hoa11_c6',
        title: 'Chương 6. Hợp chất carbonyl – Carboxylic acid',
        lessons: [
          l('hoa11_b23', 'Bài 23. Hợp chất carbonyl'),
          l('hoa11_b24', 'Bài 24. Carboxylic acid'),
          l('hoa11_b25', 'Bài 25. Ôn tập chương 6'),
        ],
      },
    ],
    12: [
      {
        id: 'hoa12_c1',
        title: 'Chương 1. Ester – Lipid',
        lessons: [
          l('hoa12_b1', 'Bài 1. Ester – Lipid'),
          l('hoa12_b2', 'Bài 2. Xà phòng và chất giặt rửa'),
          l('hoa12_b3', 'Bài 3. Ôn tập chương 1'),
        ],
      },
      {
        id: 'hoa12_c2',
        title: 'Chương 2. Carbohydrate',
        lessons: [
          l('hoa12_b4', 'Bài 4. Giới thiệu về carbohydrate. Glucose và fructose'),
          l('hoa12_b5', 'Bài 5. Saccharose và maltose'),
          l('hoa12_b6', 'Bài 6. Tinh bột và cellulose'),
          l('hoa12_b7', 'Bài 7. Ôn tập chương 2'),
        ],
      },
      {
        id: 'hoa12_c3',
        title: 'Chương 3. Hợp chất chứa nitrogen',
        lessons: [
          l('hoa12_b8', 'Bài 8. Amine'),
          l('hoa12_b9', 'Bài 9. Amino acid và peptide'),
          l('hoa12_b10', 'Bài 10. Protein và enzyme'),
          l('hoa12_b11', 'Bài 11. Ôn tập chương 3'),
        ],
      },
      {
        id: 'hoa12_c4',
        title: 'Chương 4. Polymer',
        lessons: [
          l('hoa12_b12', 'Bài 12. Đại cương về polymer'),
          l('hoa12_b13', 'Bài 13. Vật liệu polymer'),
          l('hoa12_b14', 'Bài 14. Ôn tập chương 4'),
        ],
      },
      {
        id: 'hoa12_c5',
        title: 'Chương 5. Pin điện và điện phân',
        lessons: [
          l('hoa12_b15', 'Bài 15. Thế điện cực và nguồn điện hoá học'),
          l('hoa12_b16', 'Bài 16. Điện phân'),
          l('hoa12_b17', 'Bài 17. Ôn tập chương 5'),
        ],
      },
      {
        id: 'hoa12_c6',
        title: 'Chương 6. Đại cương về kim loại',
        lessons: [
          l('hoa12_b18', 'Bài 18. Cấu tạo và liên kết trong tinh thể kim loại'),
          l('hoa12_b19', 'Bài 19. Tính chất vật lí và tính chất hoá học của kim loại'),
          l('hoa12_b20', 'Bài 20. Kim loại trong tự nhiên và phương pháp tách kim loại'),
          l('hoa12_b21', 'Bài 21. Hợp kim'),
          l('hoa12_b22', 'Bài 22. Sự ăn mòn kim loại'),
          l('hoa12_b23', 'Bài 23. Ôn tập chương 6'),
        ],
      },
      {
        id: 'hoa12_c7',
        title: 'Chương 7. Nguyên tố nhóm IA và nhóm IIA',
        lessons: [
          l('hoa12_b24', 'Bài 24. Nguyên tố nhóm IA'),
          l('hoa12_b25', 'Bài 25. Nguyên tố nhóm IIA'),
          l('hoa12_b26', 'Bài 26. Ôn tập chương 7'),
        ],
      },
      {
        id: 'hoa12_c8',
        title: 'Chương 8. Sơ lược về dãy kim loại chuyển tiếp thứ nhất và phức chất',
        lessons: [
          l('hoa12_b27', 'Bài 27. Đại cương về kim loại chuyển tiếp dãy thứ nhất'),
          l('hoa12_b28', 'Bài 28. Sơ lược về phức chất'),
          l('hoa12_b29', 'Bài 29. Một số tính chất và ứng dụng của phức chất'),
          l('hoa12_b30', 'Bài 30. Ôn tập chương 8'),
        ],
      },
    ],
  },

  // =========================================================================
  // SINH HỌC (SGK Kết nối tri thức với cuộc sống - GDPT 2018)
  // =========================================================================
  sinhhoc: {
    10: [
      {
        id: 'sinh10_mo_dau',
        title: 'Phần mở đầu',
        lessons: [
          l('sinh10_b1', 'Bài 1. Giới thiệu khái quát môn Sinh học'),
          l('sinh10_b2', 'Bài 2. Phương pháp nghiên cứu và học tập môn Sinh học'),
          l('sinh10_b3', 'Bài 3. Các cấp độ tổ chức của thế giới sống'),
        ],
      },
      {
        id: 'sinh10_c1',
        title: 'Chương 1. Thành phần hoá học của tế bào',
        lessons: [
          l('sinh10_b4', 'Bài 4. Các nguyên tố hoá học và nước'),
          l('sinh10_b5', 'Bài 5. Các phân tử sinh học'),
          l('sinh10_b6', 'Bài 6. Thực hành: Nhận biết một số phân tử sinh học'),
        ],
      },
      {
        id: 'sinh10_c2',
        title: 'Chương 2. Cấu trúc tế bào',
        lessons: [
          l('sinh10_b7', 'Bài 7. Tế bào nhân sơ'),
          l('sinh10_b8', 'Bài 8. Tế bào nhân thực'),
          l('sinh10_b9', 'Bài 9. Thực hành: Quan sát tế bào'),
        ],
      },
      {
        id: 'sinh10_c3',
        title: 'Chương 3. Trao đổi chất qua màng và truyền tin tế bào',
        lessons: [
          l('sinh10_b10', 'Bài 10. Trao đổi chất qua màng tế bào'),
          l('sinh10_b11', 'Bài 11. Thực hành: Thí nghiệm co và phản co nguyên sinh'),
          l('sinh10_b12', 'Bài 12. Truyền tin tế bào'),
        ],
      },
      {
        id: 'sinh10_c4',
        title: 'Chương 4. Chuyển hoá năng lượng trong tế bào',
        lessons: [
          l('sinh10_b13', 'Bài 13. Khái quát về chuyển hoá vật chất và năng lượng'),
          l('sinh10_b14', 'Bài 14. Phân giải và tổng hợp các chất trong tế bào'),
          l('sinh10_b15', 'Bài 15. Thực hành: Thí nghiệm ảnh hưởng của một số yếu tố đến hoạt tính enzyme'),
        ],
      },
      {
        id: 'sinh10_c5',
        title: 'Chương 5. Chu kì tế bào và phân bào',
        lessons: [
          l('sinh10_b16', 'Bài 16. Chu kì tế bào và nguyên phân'),
          l('sinh10_b17', 'Bài 17. Giảm phân'),
          l('sinh10_b18', 'Bài 18. Thực hành: Quan sát tiêu bản quá trình nguyên phân và giảm phân'),
          l('sinh10_b19', 'Bài 19. Công nghệ tế bào'),
        ],
      },
      {
        id: 'sinh10_c6',
        title: 'Chương 6. Sinh học vi sinh vật',
        lessons: [
          l('sinh10_b20', 'Bài 20. Sự đa dạng và phương pháp nghiên cứu vi sinh vật'),
          l('sinh10_b21', 'Bài 21. Trao đổi chất, sinh trưởng và sinh sản ở vi sinh vật'),
          l('sinh10_b22', 'Bài 22. Vai trò và ứng dụng của vi sinh vật'),
          l('sinh10_b23', 'Bài 23. Thực hành: Nghiên cứu vi sinh vật và lên men'),
        ],
      },
      {
        id: 'sinh10_c7',
        title: 'Chương 7. Virus',
        lessons: [
          l('sinh10_b24', 'Bài 24. Khái quát về virus'),
          l('sinh10_b25', 'Bài 25. Một số bệnh do virus và các biện pháp phòng chống'),
        ],
      },
    ],
    11: [
      {
        id: 'sinh11_c1',
        title: 'Chương 1. Trao đổi chất và chuyển hoá năng lượng ở sinh vật',
        lessons: [
          l('sinh11_b1', 'Bài 1. Khái quát về trao đổi chất và chuyển hoá năng lượng ở sinh vật'),
          l('sinh11_b2', 'Bài 2. Trao đổi nước và khoáng ở thực vật'),
          l('sinh11_b3', 'Bài 3. Thực hành: Trao đổi nước ở thực vật và trồng cây thuỷ canh, khí canh'),
          l('sinh11_b4', 'Bài 4. Quang hợp ở thực vật'),
          l('sinh11_b5', 'Bài 5. Thực hành: Quang hợp ở thực vật'),
          l('sinh11_b6', 'Bài 6. Hô hấp ở thực vật'),
          l('sinh11_b7', 'Bài 7. Thực hành: Hô hấp ở thực vật'),
          l('sinh11_b8', 'Bài 8. Dinh dưỡng và tiêu hoá ở động vật'),
          l('sinh11_b9', 'Bài 9. Hô hấp ở động vật'),
          l('sinh11_b10', 'Bài 10. Tuần hoàn ở động vật'),
          l('sinh11_b11', 'Bài 11. Thực hành: Một số thí nghiệm về hệ tuần hoàn'),
          l('sinh11_b12', 'Bài 12. Miễn dịch ở động vật'),
          l('sinh11_b13', 'Bài 13. Bài tiết và cân bằng nội môi'),
        ],
      },
      {
        id: 'sinh11_c2',
        title: 'Chương 2. Cảm ứng ở sinh vật',
        lessons: [
          l('sinh11_b14', 'Bài 14. Khái quát về cảm ứng ở sinh vật'),
          l('sinh11_b15', 'Bài 15. Cảm ứng ở thực vật'),
          l('sinh11_b16', 'Bài 16. Thực hành: Cảm ứng ở thực vật'),
          l('sinh11_b17', 'Bài 17. Cảm ứng ở động vật'),
          l('sinh11_b18', 'Bài 18. Tập tính ở động vật'),
        ],
      },
      {
        id: 'sinh11_c3',
        title: 'Chương 3. Sinh trưởng và phát triển ở sinh vật',
        lessons: [
          l('sinh11_b19', 'Bài 19. Khái quát về sinh trưởng và phát triển ở sinh vật'),
          l('sinh11_b20', 'Bài 20. Sinh trưởng và phát triển ở thực vật'),
          l('sinh11_b21', 'Bài 21. Thực hành: Bấm ngọn, tỉa cành, tính tuổi cây'),
          l('sinh11_b22', 'Bài 22. Sinh trưởng và phát triển ở động vật'),
          l('sinh11_b23', 'Bài 23. Thực hành: Quan sát quá trình biến thái ở động vật'),
        ],
      },
      {
        id: 'sinh11_c4',
        title: 'Chương 4. Sinh sản ở sinh vật',
        lessons: [
          l('sinh11_b24', 'Bài 24. Khái quát về sinh sản ở sinh vật'),
          l('sinh11_b25', 'Bài 25. Sinh sản ở thực vật'),
          l('sinh11_b26', 'Bài 26. Thực hành: Nhân giống vô tính và thụ phấn cho cây'),
          l('sinh11_b27', 'Bài 27. Sinh sản ở động vật'),
        ],
      },
      {
        id: 'sinh11_c5',
        title: 'Chương 5. Mối quan hệ giữa các quá trình sinh lí trong cơ thể',
        lessons: [
          l('sinh11_b28', 'Bài 28. Cơ thể sinh vật là một hệ thống mở và tự điều chỉnh'),
          l('sinh11_b29', 'Bài 29. Một số ngành nghề liên quan đến sinh học cơ thể'),
        ],
      },
    ],
    12: [
      {
        id: 'sinh12_c1',
        title: 'Chương 1. Di truyền phân tử',
        lessons: [
          l('sinh12_b1', 'Bài 1. DNA và cơ chế tái bản DNA'),
          l('sinh12_b2', 'Bài 2. Gene, quá trình truyền đạt thông tin di truyền và hệ gene'),
          l('sinh12_b3', 'Bài 3. Điều hoà biểu hiện của gene'),
          l('sinh12_b4', 'Bài 4. Đột biến gene'),
          l('sinh12_b5', 'Bài 5. Công nghệ di truyền'),
          l('sinh12_b6', 'Bài 6. Thực hành: Tách chiết DNA'),
        ],
      },
      {
        id: 'sinh12_c2',
        title: 'Chương 2. Di truyền nhiễm sắc thể',
        lessons: [
          l('sinh12_b7', 'Bài 7. Cấu trúc và chức năng của nhiễm sắc thể'),
          l('sinh12_b8', 'Bài 8. Học thuyết di truyền của Mendel'),
          l('sinh12_b9', 'Bài 9. Mở rộng học thuyết Mendel'),
          l('sinh12_b10', 'Bài 10. Di truyền giới tính và di truyền liên kết với giới tính'),
          l('sinh12_b11', 'Bài 11. Liên kết gene và hoán vị gene'),
          l('sinh12_b12', 'Bài 12. Đột biến nhiễm sắc thể'),
          l('sinh12_b13', 'Bài 13. Di truyền học người và di truyền y học'),
          l('sinh12_b14', 'Bài 14. Thực hành: Quan sát một số dạng đột biến NST'),
        ],
      },
      {
        id: 'sinh12_c3',
        title: 'Chương 3. Mở rộng học thuyết di truyền nhiễm sắc thể',
        lessons: [
          l('sinh12_b15', 'Bài 15. Di truyền gene ngoài nhân'),
          l('sinh12_b16', 'Bài 16. Tương tác giữa kiểu gene với môi trường và thành tựu chọn giống'),
          l('sinh12_b17', 'Bài 17. Thực hành: Thí nghiệm về thường biến ở cây trồng'),
        ],
      },
      {
        id: 'sinh12_c4',
        title: 'Chương 4. Di truyền quần thể',
        lessons: [l('sinh12_b18', 'Bài 18. Di truyền quần thể')],
      },
      {
        id: 'sinh12_c5',
        title: 'Chương 5. Bằng chứng và các học thuyết tiến hoá',
        lessons: [
          l('sinh12_b19', 'Bài 19. Các bằng chứng tiến hoá'),
          l('sinh12_b20', 'Bài 20. Học thuyết Darwin về chọn lọc tự nhiên và hình thành loài'),
          l('sinh12_b21', 'Bài 21. Học thuyết tiến hoá tổng hợp hiện đại'),
          l('sinh12_b22', 'Bài 22. Tiến hoá lớn và quá trình phát sinh chủng loại'),
        ],
      },
      {
        id: 'sinh12_c6',
        title: 'Chương 6. Môi trường và sinh thái học quần thể',
        lessons: [
          l('sinh12_b23', 'Bài 23. Môi trường và các nhân tố sinh thái'),
          l('sinh12_b24', 'Bài 24. Sinh thái học quần thể'),
          l('sinh12_b25', 'Bài 25. Thực hành: Xác định khu vực, kiểu phân bố và ước tính mật độ quần thể'),
        ],
      },
      {
        id: 'sinh12_c7',
        title: 'Chương 7. Sinh thái học quần xã',
        lessons: [
          l('sinh12_b26', 'Bài 26. Quần xã sinh vật'),
          l('sinh12_b27', 'Bài 27. Thực hành: Tìm hiểu một số đặc trưng của quần xã sinh vật'),
          l('sinh12_b28', 'Bài 28. Hệ sinh thái'),
          l('sinh12_b29', 'Bài 29. Trao đổi vật chất và chuyển hoá năng lượng trong hệ sinh thái'),
          l('sinh12_b30', 'Bài 30. Diễn thế sinh thái'),
          l('sinh12_b31', 'Bài 31. Sinh quyển, khu sinh học và chu trình sinh – địa – hoá'),
          l('sinh12_b32', 'Bài 32. Thực hành: Thiết kế một hệ sinh thái nhân tạo'),
        ],
      },
      {
        id: 'sinh12_c8',
        title: 'Chương 8. Sinh thái học phục hồi, bảo tồn và phát triển bền vững',
        lessons: [
          l('sinh12_b33', 'Bài 33. Sinh thái học phục hồi và bảo tồn đa dạng sinh vật'),
          l('sinh12_b34', 'Bài 34. Phát triển bền vững'),
        ],
      },
    ],
  },

  // =========================================================================
  // TIẾNG ANH (Global Success – Kết nối tri thức với cuộc sống)
  // =========================================================================
  tienganh: {
    10: [
      {
        id: 'anh10_t1',
        title: 'Theme 1: Our Lives (Units 1–3)',
        lessons: [
          l('anh10_u1', 'Unit 1. Family Life'),
          l('anh10_u2', 'Unit 2. Humans and the Environment'),
          l('anh10_u3', 'Unit 3. Music'),
        ],
      },
      {
        id: 'anh10_t2',
        title: 'Theme 2: Our Society (Units 4–5)',
        lessons: [
          l('anh10_u4', 'Unit 4. For a Better Community'),
          l('anh10_u5', 'Unit 5. Inventions'),
        ],
      },
      {
        id: 'anh10_t3',
        title: 'Theme 3: Our Environment & Education (Units 6–8)',
        lessons: [
          l('anh10_u6', 'Unit 6. Gender Equality'),
          l('anh10_u7', 'Unit 7. Viet Nam and International Organisations'),
          l('anh10_u8', 'Unit 8. New Ways to Learn'),
        ],
      },
      {
        id: 'anh10_t4',
        title: 'Theme 4: Our Future (Units 9–10)',
        lessons: [
          l('anh10_u9', 'Unit 9. Protecting the Environment'),
          l('anh10_u10', 'Unit 10. Ecotourism'),
        ],
      },
    ],
    11: [
      {
        id: 'anh11_t1',
        title: 'Theme 1: Our Lives (Units 1–3)',
        lessons: [
          l('anh11_u1', 'Unit 1. A Long and Healthy Life'),
          l('anh11_u2', 'Unit 2. The Generation Gap'),
          l('anh11_u3', 'Unit 3. Cities of the Future'),
        ],
      },
      {
        id: 'anh11_t2',
        title: 'Theme 2: Our Society (Units 4–5)',
        lessons: [
          l('anh11_u4', 'Unit 4. ASEAN and Viet Nam'),
          l('anh11_u5', 'Unit 5. Global Warming'),
        ],
      },
      {
        id: 'anh11_t3',
        title: 'Theme 3: Our Environment & Education (Units 6–8)',
        lessons: [
          l('anh11_u6', 'Unit 6. Preserving Our Heritage'),
          l('anh11_u7', 'Unit 7. Education Options for School-leavers'),
          l('anh11_u8', 'Unit 8. Becoming Independent'),
        ],
      },
      {
        id: 'anh11_t4',
        title: 'Theme 4: Our Future (Units 9–10)',
        lessons: [
          l('anh11_u9', 'Unit 9. Social Issues'),
          l('anh11_u10', 'Unit 10. The Ecosystem'),
        ],
      },
    ],
    12: [
      {
        id: 'anh12_t1',
        title: 'Theme 1: Our Lives (Units 1–3)',
        lessons: [
          l('anh12_u1', 'Unit 1. Life Stories We Admire'),
          l('anh12_u2', 'Unit 2. A Multicultural World'),
          l('anh12_u3', 'Unit 3. Green Living'),
        ],
      },
      {
        id: 'anh12_t2',
        title: 'Theme 2: Our Society (Units 4–5)',
        lessons: [
          l('anh12_u4', 'Unit 4. Urbanisation'),
          l('anh12_u5', 'Unit 5. The World of Work'),
        ],
      },
      {
        id: 'anh12_t3',
        title: 'Theme 3: Our Environment & Technology (Units 6–8)',
        lessons: [
          l('anh12_u6', 'Unit 6. Artificial Intelligence'),
          l('anh12_u7', 'Unit 7. The World of Mass Media'),
          l('anh12_u8', 'Unit 8. Wildlife Conservation'),
        ],
      },
      {
        id: 'anh12_t4',
        title: 'Theme 4: Our Future (Units 9–10)',
        lessons: [
          l('anh12_u9', 'Unit 9. Career Paths'),
          l('anh12_u10', 'Unit 10. Lifelong Learning'),
        ],
      },
    ],
  },

  // =========================================================================
  // LỊCH SỬ (SGK Kết nối tri thức với cuộc sống - GDPT 2018)
  // =========================================================================
  lichsu: {
    10: [
      {
        id: 'su10_cd1',
        title: 'Chủ đề 1. Lịch sử và Sử học',
        lessons: [
          l('su10_b1', 'Bài 1. Hiện thực lịch sử và lịch sử được con người nhận thức'),
          l('su10_b2', 'Bài 2. Tri thức lịch sử và cuộc sống'),
        ],
      },
      {
        id: 'su10_cd2',
        title: 'Chủ đề 2. Vai trò của Sử học',
        lessons: [l('su10_b3', 'Bài 3. Vai trò của sử học')],
      },
      {
        id: 'su10_cd3',
        title: 'Chủ đề 3. Một số nền văn minh thế giới thời cổ – trung đại',
        lessons: [
          l('su10_b4', 'Bài 4. Khái niệm văn minh. Một số nền văn minh phương Đông thời cổ – trung đại'),
          l('su10_b5', 'Bài 5. Một số nền văn minh phương Tây thời cổ – trung đại'),
        ],
      },
      {
        id: 'su10_cd4',
        title: 'Chủ đề 4. Cuộc cách mạng công nghiệp trong lịch sử thế giới',
        lessons: [
          l('su10_b6', 'Bài 6. Các cuộc cách mạng công nghiệp thời cận đại'),
          l('su10_b7', 'Bài 7. Các cuộc cách mạng công nghiệp thời hiện đại'),
        ],
      },
      {
        id: 'su10_cd5',
        title: 'Chủ đề 5. Văn minh Đông Nam Á thời cổ – trung đại',
        lessons: [
          l('su10_b8', 'Bài 8. Hành trình phát triển và thành tựu của văn minh Đông Nam Á thời cổ – trung đại'),
        ],
      },
      {
        id: 'su10_cd6',
        title: 'Chủ đề 6. Một số nền văn minh trên đất nước Việt Nam (trước năm 1858)',
        lessons: [
          l('su10_b9', 'Bài 9. Một số nền văn minh cổ trên đất nước Việt Nam'),
          l('su10_b10', 'Bài 10. Văn minh Đại Việt'),
        ],
      },
      {
        id: 'su10_cd7',
        title: 'Chủ đề 7. Cộng đồng các dân tộc Việt Nam',
        lessons: [
          l('su10_b11', 'Bài 11. Các dân tộc trên đất nước Việt Nam'),
          l('su10_b12', 'Bài 12. Khái quát về đời sống vật chất và tinh thần của cộng đồng các dân tộc Việt Nam'),
          l('su10_b13', 'Bài 13. Khối đại đoàn kết dân tộc trong lịch sử Việt Nam'),
        ],
      },
    ],
    11: [
      {
        id: 'su11_cd1',
        title: 'Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản',
        lessons: [
          l('su11_b1', 'Bài 1. Một số vấn đề chung về cách mạng tư sản'),
          l('su11_b2', 'Bài 2. Sự xác lập và phát triển của chủ nghĩa tư bản'),
        ],
      },
      {
        id: 'su11_cd2',
        title: 'Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay',
        lessons: [
          l('su11_b3', 'Bài 3. Sự hình thành Liên bang Cộng hoà xã hội chủ nghĩa Xô viết'),
          l('su11_b4', 'Bài 4. Sự phát triển của chủ nghĩa xã hội từ sau Chiến tranh thế giới thứ hai đến nay'),
        ],
      },
      {
        id: 'su11_cd3',
        title: 'Chủ đề 3. Quá trình giành độc lập dân tộc của các quốc gia Đông Nam Á',
        lessons: [
          l('su11_b5', 'Bài 5. Quá trình xâm lược và cai trị của chủ nghĩa thực dân ở Đông Nam Á'),
          l('su11_b6', 'Bài 6. Hành trình đi đến độc lập dân tộc ở Đông Nam Á'),
        ],
      },
      {
        id: 'su11_cd4',
        title: 'Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và chiến tranh giải phóng dân tộc (trước 1945)',
        lessons: [
          l('su11_b7', 'Bài 7. Chiến tranh bảo vệ Tổ quốc trong lịch sử Việt Nam'),
          l('su11_b8', 'Bài 8. Một số cuộc khởi nghĩa và chiến tranh giải phóng trong lịch sử Việt Nam (từ thế kỉ III TCN đến cuối thế kỉ XIX)'),
        ],
      },
      {
        id: 'su11_cd5',
        title: 'Chủ đề 5. Một số cuộc cải cách lớn trong lịch sử Việt Nam (trước năm 1858)',
        lessons: [
          l('su11_b9', 'Bài 9. Cuộc cải cách của Hồ Quý Ly và triều Hồ'),
          l('su11_b10', 'Bài 10. Cuộc cải cách của Lê Thánh Tông (thế kỉ XV)'),
          l('su11_b11', 'Bài 11. Cuộc cải cách của Minh Mạng (nửa đầu thế kỉ XIX)'),
        ],
      },
      {
        id: 'su11_cd6',
        title: 'Chủ đề 6. Lịch sử bảo vệ chủ quyền, các quyền và lợi ích hợp pháp của Việt Nam ở Biển Đông',
        lessons: [
          l('su11_b12', 'Bài 12. Vị trí và tầm quan trọng của Biển Đông'),
          l('su11_b13', 'Bài 13. Việt Nam và Biển Đông'),
        ],
      },
    ],
    12: [
      {
        id: 'su12_cd1',
        title: 'Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh',
        lessons: [
          l('su12_b1', 'Bài 1. Liên hợp quốc'),
          l('su12_b2', 'Bài 2. Trật tự thế giới trong Chiến tranh lạnh'),
          l('su12_b3', 'Bài 3. Trật tự thế giới sau Chiến tranh lạnh'),
        ],
      },
      {
        id: 'su12_cd2',
        title: 'Chủ đề 2. ASEAN: Những chặng đường lịch sử',
        lessons: [
          l('su12_b4', 'Bài 4. Sự ra đời và phát triển của Hiệp hội các quốc gia Đông Nam Á (ASEAN)'),
          l('su12_b5', 'Bài 5. Cộng đồng ASEAN: Từ ý tưởng đến hiện thực'),
        ],
      },
      {
        id: 'su12_cd3',
        title: 'Chủ đề 3. Cách mạng tháng Tám 1945, chiến tranh giải phóng dân tộc và bảo vệ Tổ quốc (từ tháng 8/1945 đến nay)',
        lessons: [
          l('su12_b6', 'Bài 6. Cách mạng tháng Tám năm 1945'),
          l('su12_b7', 'Bài 7. Cuộc kháng chiến chống thực dân Pháp (1945 – 1954)'),
          l('su12_b8', 'Bài 8. Cuộc kháng chiến chống Mỹ, cứu nước (1954 – 1975)'),
          l('su12_b9', 'Bài 9. Cuộc đấu tranh bảo vệ Tổ quốc từ sau tháng 4 – 1975 đến nay. Một số bài học lịch sử'),
        ],
      },
      {
        id: 'su12_cd4',
        title: 'Chủ đề 4. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay',
        lessons: [
          l('su12_b10', 'Bài 10. Khái quát về công cuộc Đổi mới từ năm 1986 đến nay'),
          l('su12_b11', 'Bài 11. Thành tựu cơ bản và bài học của công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay'),
        ],
      },
      {
        id: 'su12_cd5',
        title: 'Chủ đề 5. Lịch sử đối ngoại của Việt Nam thời cận – hiện đại',
        lessons: [
          l('su12_b12', 'Bài 12. Hoạt động đối ngoại của Việt Nam trong đấu tranh giành độc lập dân tộc (từ đầu thế kỉ XX đến 1945)'),
          l('su12_b13', 'Bài 13. Hoạt động đối ngoại của Việt Nam trong kháng chiến chống Pháp (1945 – 1954) và chống Mỹ (1954 – 1975)'),
          l('su12_b14', 'Bài 14. Hoạt động đối ngoại của Việt Nam từ năm 1975 đến nay'),
        ],
      },
      {
        id: 'su12_cd6',
        title: 'Chủ đề 6. Hồ Chí Minh trong lịch sử Việt Nam',
        lessons: [
          l('su12_b15', 'Bài 15. Khái quát cuộc đời và sự nghiệp của Hồ Chí Minh'),
          l('su12_b16', 'Bài 16. Hồ Chí Minh – Anh hùng giải phóng dân tộc'),
          l('su12_b17', 'Bài 17. Dấu ấn Hồ Chí Minh trong lòng nhân dân thế giới và Việt Nam'),
        ],
      },
    ],
  },

  // =========================================================================
  // ĐỊA LÍ (SGK Kết nối tri thức với cuộc sống - GDPT 2018)
  // =========================================================================
  diali: {
    10: [
      {
        id: 'dia10_c1',
        title: 'Chương 1. Sử dụng bản đồ',
        lessons: [
          l('dia10_b1', 'Bài 1. Môn Địa lí với định hướng nghề nghiệp'),
          l('dia10_b2', 'Bài 2. Phương pháp biểu hiện các đối tượng địa lí trên bản đồ'),
          l('dia10_b3', 'Bài 3. Sử dụng bản đồ trong học tập và đời sống, một số ứng dụng của GPS và bản đồ số'),
        ],
      },
      {
        id: 'dia10_c2',
        title: 'Chương 2–3. Trái Đất và Thạch quyển',
        lessons: [
          l('dia10_b4', 'Bài 4. Sự hình thành Trái Đất, vỏ Trái Đất và vật liệu cấu tạo vỏ Trái Đất'),
          l('dia10_b5', 'Bài 5. Hệ quả địa lí các chuyển động của Trái Đất'),
          l('dia10_b6', 'Bài 6. Thạch quyển. Thuyết kiến tạo mảng'),
          l('dia10_b7', 'Bài 7. Nội lực và ngoại lực'),
          l('dia10_b8', 'Bài 8. Thực hành: Sự phân bố các vành đai động đất, núi lửa'),
        ],
      },
      {
        id: 'dia10_c4',
        title: 'Chương 4–7. Khí quyển, Thuỷ quyển, Sinh quyển & Quy luật vỏ địa lí',
        lessons: [
          l('dia10_b9', 'Bài 9. Khí quyển, các yếu tố khí hậu'),
          l('dia10_b11', 'Bài 11. Thuỷ quyển, nước trên lục địa'),
          l('dia10_b12', 'Bài 12. Nước biển và đại dương'),
          l('dia10_b14', 'Bài 14. Đất trên Trái Đất'),
          l('dia10_b15', 'Bài 15. Sinh quyển'),
          l('dia10_b17', 'Bài 17. Vỏ địa lí, quy luật thống nhất và hoàn chỉnh của vỏ địa lí'),
          l('dia10_b18', 'Bài 18. Quy luật địa đới và quy luật phi địa đới'),
        ],
      },
      {
        id: 'dia10_c8',
        title: 'Chương 8–9. Địa lí dân cư và Các nguồn lực phát triển kinh tế',
        lessons: [
          l('dia10_b19', 'Bài 19. Quy mô dân số, gia tăng dân số và cơ cấu dân số thế giới'),
          l('dia10_b20', 'Bài 20. Phân bố dân cư và đô thị hoá trên thế giới'),
          l('dia10_b21', 'Bài 21. Các nguồn lực phát triển kinh tế'),
          l('dia10_b22', 'Bài 22. Thị trường và một số tiêu chí đánh giá sự phát triển kinh tế'),
        ],
      },
      {
        id: 'dia10_c10',
        title: 'Chương 10–13. Địa lí các ngành kinh tế & Phát triển bền vững',
        lessons: [
          l('dia10_b24', 'Bài 24. Địa lí ngành nông nghiệp'),
          l('dia10_b25', 'Bài 25. Địa lí ngành lâm nghiệp và ngành thuỷ sản'),
          l('dia10_b28', 'Bài 28. Địa lí một số ngành công nghiệp'),
          l('dia10_b34', 'Bài 34. Địa lí ngành giao thông vận tải'),
          l('dia10_b36', 'Bài 36. Địa lí ngành du lịch'),
          l('dia10_b37', 'Bài 37. Địa lí ngành thương mại và ngành tài chính ngân hàng'),
          l('dia10_b40', 'Bài 40. Phát triển bền vững và tăng trưởng xanh'),
        ],
      },
    ],
    11: [
      {
        id: 'dia11_p1',
        title: 'Phần một. Một số vấn đề về kinh tế – xã hội thế giới',
        lessons: [
          l('dia11_b1', 'Bài 1. Sự khác biệt về trình độ phát triển kinh tế – xã hội của các nhóm nước'),
          l('dia11_b2', 'Bài 2. Toàn cầu hoá và khu vực hoá kinh tế'),
          l('dia11_b4', 'Bài 4. Một số tổ chức quốc tế và khu vực, an ninh toàn cầu'),
        ],
      },
      {
        id: 'dia11_p2_1',
        title: 'Phần hai (I–II). Khu vực Mỹ La-tinh & Liên minh châu Âu (EU)',
        lessons: [
          l('dia11_b6', 'Bài 6. Vị trí địa lí, điều kiện tự nhiên, dân cư và xã hội khu vực Mỹ La-tinh'),
          l('dia11_b7', 'Bài 7. Kinh tế khu vực Mỹ La-tinh'),
          l('dia11_b9', 'Bài 9. Liên minh châu Âu – một liên kết kinh tế khu vực lớn'),
        ],
      },
      {
        id: 'dia11_p2_2',
        title: 'Phần hai (III–IV). Khu vực Đông Nam Á & Tây Nam Á',
        lessons: [
          l('dia11_b11', 'Bài 11. Vị trí địa lí, điều kiện tự nhiên, dân cư và xã hội khu vực Đông Nam Á'),
          l('dia11_b12', 'Bài 12. Kinh tế khu vực Đông Nam Á'),
          l('dia11_b13', 'Bài 13. Hiệp hội các quốc gia Đông Nam Á (ASEAN)'),
          l('dia11_b15', 'Bài 15. Vị trí địa lí, điều kiện tự nhiên, dân cư và xã hội khu vực Tây Nam Á'),
          l('dia11_b16', 'Bài 16. Kinh tế khu vực Tây Nam Á'),
        ],
      },
      {
        id: 'dia11_p2_3',
        title: 'Phần hai (V–VIII). Một số quốc gia lớn (Hoa Kỳ, LB Nga, Nhật Bản, Trung Quốc)',
        lessons: [
          l('dia11_b20', 'Bài 20. Vị trí địa lí, điều kiện tự nhiên, dân cư và xã hội Liên bang Nga'),
          l('dia11_b21', 'Bài 21. Kinh tế Liên bang Nga'),
          l('dia11_b23', 'Bài 23. Vị trí địa lí, điều kiện tự nhiên, dân cư và xã hội Nhật Bản'),
          l('dia11_b24', 'Bài 24. Kinh tế Nhật Bản'),
        ],
      },
    ],
    12: [
      {
        id: 'dia12_p1',
        title: 'Phần 1. Địa lí tự nhiên',
        lessons: [
          l('dia12_b1', 'Bài 1. Vị trí địa lí và phạm vi lãnh thổ'),
          l('dia12_b2', 'Bài 2. Thiên nhiên nhiệt đới ẩm gió mùa'),
          l('dia12_b3', 'Bài 3. Sự phân hoá đa dạng của thiên nhiên'),
          l('dia12_b4', 'Bài 4. Thực hành: Viết báo cáo về sự phân hoá tự nhiên Việt Nam'),
          l('dia12_b5', 'Bài 5. Vấn đề sử dụng hợp lí tài nguyên thiên nhiên và bảo vệ môi trường'),
        ],
      },
      {
        id: 'dia12_p2',
        title: 'Phần 2. Địa lí dân cư',
        lessons: [
          l('dia12_b6', 'Bài 6. Dân số Việt Nam'),
          l('dia12_b7', 'Bài 7. Lao động và việc làm'),
          l('dia12_b8', 'Bài 8. Đô thị hoá'),
          l('dia12_b9', 'Bài 9. Thực hành: Viết báo cáo về một chủ đề dân cư Việt Nam'),
        ],
      },
      {
        id: 'dia12_p3',
        title: 'Phần 3. Địa lí các ngành kinh tế',
        lessons: [
          l('dia12_b10', 'Bài 10. Chuyển dịch cơ cấu kinh tế'),
          l('dia12_b11', 'Bài 11. Vấn đề phát triển ngành nông nghiệp'),
          l('dia12_b12', 'Bài 12. Vấn đề phát triển ngành lâm nghiệp và ngành thuỷ sản'),
          l('dia12_b13', 'Bài 13. Tổ chức lãnh thổ nông nghiệp'),
          l('dia12_b15', 'Bài 15. Vấn đề phát triển ngành công nghiệp'),
          l('dia12_b16', 'Bài 16. Vấn đề phát triển một số ngành công nghiệp trọng điểm'),
          l('dia12_b17', 'Bài 17. Tổ chức lãnh thổ công nghiệp'),
          l('dia12_b19', 'Bài 19. Vấn đề phát triển giao thông vận tải và thông tin liên lạc'),
          l('dia12_b20', 'Bài 20. Vấn đề phát triển ngành nội thương và ngoại thương'),
          l('dia12_b21', 'Bài 21. Vấn đề phát triển ngành du lịch'),
        ],
      },
      {
        id: 'dia12_p4',
        title: 'Phần 4. Địa lí các vùng kinh tế',
        lessons: [
          l('dia12_b23', 'Bài 23. Khái quát về các vùng kinh tế và vùng Trung du và miền núi Bắc Bộ'),
          l('dia12_b24', 'Bài 24. Vấn đề phát triển kinh tế – xã hội ở Đồng bằng sông Hồng'),
          l('dia12_b25', 'Bài 25. Vấn đề phát triển kinh tế – xã hội ở Bắc Trung Bộ và duyên hải miền Trung'),
          l('dia12_b27', 'Bài 27. Vấn đề phát triển kinh tế – xã hội ở Tây Nguyên'),
          l('dia12_b28', 'Bài 28. Vấn đề phát triển kinh tế – xã hội ở Đông Nam Bộ'),
          l('dia12_b30', 'Bài 30. Vấn đề phát triển kinh tế – xã hội ở Đồng bằng sông Cửu Long'),
          l('dia12_b32', 'Bài 32. Phát triển các vùng kinh tế trọng điểm'),
          l('dia12_b33', 'Bài 33. Phát triển kinh tế và đảm bảo quốc phòng an ninh ở Biển Đông và các đảo, quần đảo'),
        ],
      },
      {
        id: 'dia12_p5',
        title: 'Phần 5. Địa lí địa phương',
        lessons: [l('dia12_b35', 'Bài 35. Thực hành: Tìm hiểu địa lí địa phương')],
      },
    ],
  },

  // =========================================================================
  // GIÁO DỤC KINH TẾ VÀ PHÁP LUẬT (SGK Kết nối tri thức với cuộc sống)
  // =========================================================================
  gdktpl: {
    10: [
      {
        id: 'ktpl10_cd1',
        title: 'Chủ đề 1. Nền kinh tế và các chủ thể của nền kinh tế',
        lessons: [
          l('ktpl10_b1', 'Bài 1. Các hoạt động kinh tế cơ bản trong đời sống xã hội'),
          l('ktpl10_b2', 'Bài 2. Các chủ thể của nền kinh tế'),
        ],
      },
      {
        id: 'ktpl10_cd2',
        title: 'Chủ đề 2. Thị trường và cơ chế thị trường',
        lessons: [
          l('ktpl10_b3', 'Bài 3. Thị trường'),
          l('ktpl10_b4', 'Bài 4. Cơ chế thị trường'),
        ],
      },
      {
        id: 'ktpl10_cd3',
        title: 'Chủ đề 3. Ngân sách nhà nước và thuế',
        lessons: [
          l('ktpl10_b5', 'Bài 5. Ngân sách nhà nước'),
          l('ktpl10_b6', 'Bài 6. Thuế'),
        ],
      },
      {
        id: 'ktpl10_cd4',
        title: 'Chủ đề 4. Sản xuất kinh doanh và các mô hình sản xuất kinh doanh',
        lessons: [
          l('ktpl10_b7', 'Bài 7. Sản xuất kinh doanh và các mô hình sản xuất kinh doanh'),
        ],
      },
      {
        id: 'ktpl10_cd5',
        title: 'Chủ đề 5. Tín dụng và cách sử dụng các dịch vụ tín dụng trong đời sống',
        lessons: [
          l('ktpl10_b8', 'Bài 8. Tín dụng và vai trò của tín dụng trong đời sống'),
          l('ktpl10_b9', 'Bài 9. Dịch vụ tín dụng'),
        ],
      },
      {
        id: 'ktpl10_cd6',
        title: 'Chủ đề 6. Lập kế hoạch tài chính cá nhân',
        lessons: [l('ktpl10_b10', 'Bài 10. Lập kế hoạch tài chính cá nhân')],
      },
      {
        id: 'ktpl10_cd7',
        title: 'Chủ đề 7. Pháp luật nước Cộng hoà xã hội chủ nghĩa Việt Nam',
        lessons: [
          l('ktpl10_b11', 'Bài 11. Khái niệm, đặc điểm và vai trò của pháp luật'),
          l('ktpl10_b12', 'Bài 12. Hệ thống pháp luật và văn bản pháp luật Việt Nam'),
          l('ktpl10_b13', 'Bài 13. Thực hiện pháp luật'),
        ],
      },
      {
        id: 'ktpl10_cd8',
        title: 'Chủ đề 8. Hiến pháp nước Cộng hoà xã hội chủ nghĩa Việt Nam',
        lessons: [
          l('ktpl10_b14', 'Bài 14. Giới thiệu về Hiến pháp nước Cộng hoà xã hội chủ nghĩa Việt Nam'),
          l('ktpl10_b15', 'Bài 15. Nội dung cơ bản của Hiến pháp về chế độ chính trị'),
          l('ktpl10_b16', 'Bài 16. Quyền con người, quyền và nghĩa vụ cơ bản của công dân trong Hiến pháp'),
          l('ktpl10_b17', 'Bài 17. Nội dung cơ bản của Hiến pháp về kinh tế, văn hoá, xã hội, giáo dục, khoa học, công nghệ, môi trường'),
          l('ktpl10_b18', 'Bài 18. Nội dung cơ bản của Hiến pháp về bộ máy nhà nước'),
        ],
      },
      {
        id: 'ktpl10_cd9',
        title: 'Chủ đề 9. Hệ thống chính trị nước Cộng hoà xã hội chủ nghĩa Việt Nam',
        lessons: [
          l('ktpl10_b19', 'Bài 19. Đặc điểm, cấu trúc của hệ thống chính trị Việt Nam'),
          l('ktpl10_b20', 'Bài 20. Uỷ ban nhân dân và Hội đồng nhân dân'),
        ],
      },
    ],
    11: [
      {
        id: 'ktpl11_cd1',
        title: 'Chủ đề 1. Cạnh tranh, cung – cầu trong nền kinh tế thị trường',
        lessons: [
          l('ktpl11_b1', 'Bài 1. Cạnh tranh trong nền kinh tế thị trường'),
          l('ktpl11_b2', 'Bài 2. Cung – cầu trong nền kinh tế thị trường'),
        ],
      },
      {
        id: 'ktpl11_cd2',
        title: 'Chủ đề 2. Lạm phát, thất nghiệp',
        lessons: [
          l('ktpl11_b3', 'Bài 3. Lạm phát'),
          l('ktpl11_b4', 'Bài 4. Thất nghiệp'),
        ],
      },
      {
        id: 'ktpl11_cd3',
        title: 'Chủ đề 3. Thị trường lao động và việc làm',
        lessons: [l('ktpl11_b5', 'Bài 5. Thị trường lao động và việc làm')],
      },
      {
        id: 'ktpl11_cd4',
        title: 'Chủ đề 4. Ý tưởng, cơ hội kinh doanh và năng lực của người kinh doanh',
        lessons: [
          l('ktpl11_b6', 'Bài 6. Ý tưởng, cơ hội kinh doanh và các năng lực cần thiết của người kinh doanh'),
        ],
      },
      {
        id: 'ktpl11_cd5',
        title: 'Chủ đề 5. Đạo đức kinh doanh',
        lessons: [l('ktpl11_b7', 'Bài 7. Đạo đức kinh doanh')],
      },
      {
        id: 'ktpl11_cd6',
        title: 'Chủ đề 6. Văn hoá tiêu dùng',
        lessons: [l('ktpl11_b8', 'Bài 8. Văn hoá tiêu dùng')],
      },
      {
        id: 'ktpl11_cd7',
        title: 'Chủ đề 7. Quyền bình đẳng của công dân trước pháp luật',
        lessons: [
          l('ktpl11_b9', 'Bài 9. Quyền bình đẳng của công dân trước pháp luật'),
          l('ktpl11_b10', 'Bài 10. Bình đẳng trong các lĩnh vực'),
          l('ktpl11_b11', 'Bài 11. Quyền bình đẳng giữa các dân tộc'),
          l('ktpl11_b12', 'Bài 12. Quyền bình đẳng giữa các tôn giáo'),
        ],
      },
      {
        id: 'ktpl11_cd8',
        title: 'Chủ đề 8. Một số quyền dân chủ cơ bản của công dân',
        lessons: [
          l('ktpl11_b13', 'Bài 13. Quyền và nghĩa vụ công dân trong tham gia quản lí nhà nước và xã hội'),
          l('ktpl11_b14', 'Bài 14. Quyền và nghĩa vụ công dân về bầu cử và ứng cử'),
          l('ktpl11_b15', 'Bài 15. Quyền và nghĩa vụ công dân về khiếu nại, tố cáo'),
          l('ktpl11_b16', 'Bài 16. Quyền và nghĩa vụ công dân về bảo vệ Tổ quốc'),
        ],
      },
      {
        id: 'ktpl11_cd9',
        title: 'Chủ đề 9. Một số quyền tự do cơ bản của công dân',
        lessons: [
          l('ktpl11_b17', 'Bài 17. Quyền bất khả xâm phạm về thân thể và bảo hộ về tính mạng, sức khoẻ, danh dự, nhân phẩm'),
          l('ktpl11_b18', 'Bài 18. Quyền bất khả xâm phạm về chỗ ở của công dân'),
          l('ktpl11_b19', 'Bài 19. Quyền được bảo đảm an toàn và bí mật thư tín, điện thoại, điện tín'),
          l('ktpl11_b20', 'Bài 20. Quyền và nghĩa vụ về tự do ngôn luận, báo chí và tiếp cận thông tin'),
          l('ktpl11_b21', 'Bài 21. Quyền và nghĩa vụ về tự do tín ngưỡng và tôn giáo'),
        ],
      },
    ],
    12: [
      {
        id: 'ktpl12_cd1',
        title: 'Chủ đề 1. Tăng trưởng và phát triển kinh tế',
        lessons: [l('ktpl12_b1', 'Bài 1. Tăng trưởng và phát triển kinh tế')],
      },
      {
        id: 'ktpl12_cd2',
        title: 'Chủ đề 2. Hội nhập kinh tế quốc tế',
        lessons: [l('ktpl12_b2', 'Bài 2. Hội nhập kinh tế quốc tế')],
      },
      {
        id: 'ktpl12_cd3',
        title: 'Chủ đề 3. Bảo hiểm và an sinh xã hội',
        lessons: [
          l('ktpl12_b3', 'Bài 3. Bảo hiểm'),
          l('ktpl12_b4', 'Bài 4. An sinh xã hội'),
        ],
      },
      {
        id: 'ktpl12_cd4',
        title: 'Chủ đề 4. Lập kế hoạch kinh doanh',
        lessons: [l('ktpl12_b5', 'Bài 5. Lập kế hoạch kinh doanh')],
      },
      {
        id: 'ktpl12_cd5',
        title: 'Chủ đề 5. Trách nhiệm xã hội của doanh nghiệp',
        lessons: [l('ktpl12_b6', 'Bài 6. Trách nhiệm xã hội của doanh nghiệp')],
      },
      {
        id: 'ktpl12_cd6',
        title: 'Chủ đề 6. Quản lí thu, chi trong gia đình',
        lessons: [l('ktpl12_b7', 'Bài 7. Quản lí thu, chi trong gia đình')],
      },
      {
        id: 'ktpl12_cd7',
        title: 'Chủ đề 7. Một số quyền và nghĩa vụ của công dân về kinh tế',
        lessons: [
          l('ktpl12_b8', 'Bài 8. Quyền và nghĩa vụ của công dân về kinh doanh và nộp thuế'),
          l('ktpl12_b9', 'Bài 9. Quyền và nghĩa vụ của công dân về sở hữu tài sản và tôn trọng tài sản của người khác'),
        ],
      },
      {
        id: 'ktpl12_cd8',
        title: 'Chủ đề 8. Quyền và nghĩa vụ của công dân về văn hoá, xã hội',
        lessons: [
          l('ktpl12_b10', 'Bài 10. Quyền và nghĩa vụ của công dân trong hôn nhân và gia đình'),
          l('ktpl12_b11', 'Bài 11. Quyền và nghĩa vụ của công dân trong học tập'),
          l('ktpl12_b12', 'Bài 12. Quyền và nghĩa vụ của công dân trong bảo vệ, chăm sóc sức khoẻ và bảo đảm an sinh xã hội'),
          l('ktpl12_b13', 'Bài 13. Quyền và nghĩa vụ của công dân trong bảo vệ di sản văn hoá, môi trường và tài nguyên thiên nhiên'),
        ],
      },
      {
        id: 'ktpl12_cd9',
        title: 'Chủ đề 9. Một số vấn đề cơ bản của pháp luật quốc tế',
        lessons: [
          l('ktpl12_b14', 'Bài 14. Một số vấn đề chung về pháp luật quốc tế'),
          l('ktpl12_b15', 'Bài 15. Công pháp quốc tế về dân cư, lãnh thổ và chủ quyền quốc gia'),
          l('ktpl12_b16', 'Bài 16. Nguyên tắc cơ bản của Tổ chức Thương mại thế giới và hợp đồng thương mại quốc tế'),
        ],
      },
    ],
  },

  // =========================================================================
  // TIN HỌC (SGK Kết nối tri thức với cuộc sống - Chung + ICT + CS)
  // =========================================================================
  tinhoc: {
    10: [
      {
        id: 'tin10_cd1',
        title: 'Chủ đề 1. Máy tính và xã hội tri thức',
        track: 'chung',
        lessons: [
          l('tin10_b1', 'Bài 1. Thông tin và xử lí thông tin'),
          l('tin10_b2', 'Bài 2. Vai trò của thiết bị thông minh và tin học đối với xã hội'),
          l('tin10_b3', 'Bài 3. Một số kiểu dữ liệu và dữ liệu văn bản'),
          l('tin10_b4', 'Bài 4. Hệ nhị phân và dữ liệu số nguyên'),
          l('tin10_b5', 'Bài 5. Dữ liệu lôgic'),
          l('tin10_b6', 'Bài 6. Dữ liệu âm thanh và hình ảnh'),
        ],
      },
      {
        id: 'tin10_cd2',
        title: 'Chủ đề 2. Mạng máy tính và Internet',
        track: 'chung',
        lessons: [
          l('tin10_b7', 'Bài 7. Thực hành sử dụng thiết bị số thông dụng'),
          l('tin10_b8', 'Bài 8. Mạng máy tính trong cuộc sống hiện đại'),
          l('tin10_b9', 'Bài 9. An toàn trên không gian mạng'),
        ],
      },
      {
        id: 'tin10_cd3',
        title: 'Chủ đề 3. Đạo đức, pháp luật và văn hoá trong môi trường số',
        track: 'chung',
        lessons: [
          l('tin10_b10', 'Bài 10. Thực hành khai thác tài nguyên trên Internet'),
          l('tin10_b11', 'Bài 11. Ứng xử trên môi trường số. Nghĩa vụ tôn trọng bản quyền'),
        ],
      },
      {
        id: 'tin10_cd4',
        title: 'Chủ đề 4. Ứng dụng tin học',
        track: 'chung',
        lessons: [
          l('tin10_b12', 'Bài 12. Phần mềm thiết kế đồ hoạ'),
          l('tin10_b13', 'Bài 13. Bổ sung các đối tượng đồ hoạ'),
          l('tin10_b14', 'Bài 14. Làm việc với đối tượng đường và văn bản'),
          l('tin10_b15', 'Bài 15. Hoàn thiện hình ảnh đồ hoạ'),
        ],
      },
      {
        id: 'tin10_cd5',
        title: 'Chủ đề 5. Giải quyết vấn đề với sự trợ giúp của máy tính (Python)',
        track: 'chung',
        lessons: [
          l('tin10_b16', 'Bài 16. Ngôn ngữ lập trình bậc cao và Python'),
          l('tin10_b17', 'Bài 17. Biến và lệnh gán'),
          l('tin10_b18', 'Bài 18. Các lệnh vào ra đơn giản'),
          l('tin10_b19', 'Bài 19. Câu lệnh điều kiện if'),
          l('tin10_b20', 'Bài 20. Câu lệnh lặp for'),
          l('tin10_b21', 'Bài 21. Câu lệnh lặp while'),
          l('tin10_b22', 'Bài 22. Kiểu dữ liệu danh sách'),
          l('tin10_b23', 'Bài 23. Một số lệnh làm việc với dữ liệu danh sách'),
          l('tin10_b24', 'Bài 24. Xâu kí tự'),
          l('tin10_b25', 'Bài 25. Một số lệnh làm việc với xâu kí tự'),
          l('tin10_b26', 'Bài 26. Hàm trong Python'),
          l('tin10_b27', 'Bài 27. Tham số của hàm'),
          l('tin10_b28', 'Bài 28. Phạm vi của biến'),
          l('tin10_b29', 'Bài 29. Nhận biết lỗi chương trình'),
          l('tin10_b30', 'Bài 30. Kiểm thử và gỡ lỗi chương trình'),
          l('tin10_b31', 'Bài 31. Thực hành viết chương trình đơn giản'),
          l('tin10_b32', 'Bài 32. Ôn tập lập trình Python'),
        ],
      },
      {
        id: 'tin10_cd6',
        title: 'Chủ đề 6. Hướng nghiệp với Tin học',
        track: 'chung',
        lessons: [
          l('tin10_b33', 'Bài 33. Nghề thiết kế đồ hoạ máy tính'),
          l('tin10_b34', 'Bài 34. Nghề phát triển phần mềm'),
        ],
      },
    ],
    11: [
      {
        id: 'tin11_cd1',
        title: 'Chủ đề 1. Máy tính và xã hội tri thức',
        track: 'chung',
        lessons: [
          l('tin11_b1', 'Bài 1. Hệ điều hành'),
          l('tin11_b2', 'Bài 2. Thực hành sử dụng hệ điều hành'),
          l('tin11_b3', 'Bài 3. Phần mềm nguồn mở và phần mềm chạy trên Internet'),
          l('tin11_b4', 'Bài 4. Bên trong máy tính'),
          l('tin11_b5', 'Bài 5. Kết nối máy tính với các thiết bị số'),
        ],
      },
      {
        id: 'tin11_cd2',
        title: 'Chủ đề 2. Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin',
        track: 'chung',
        lessons: [
          l('tin11_b6', 'Bài 6. Lưu trữ và chia sẻ tệp tin trên Internet'),
          l('tin11_b7', 'Bài 7. Thực hành tìm kiếm thông tin trên Internet'),
          l('tin11_b8', 'Bài 8. Thực hành nâng cao sử dụng thư điện tử và mạng xã hội'),
        ],
      },
      {
        id: 'tin11_cd3',
        title: 'Chủ đề 3. Đạo đức, pháp luật và văn hoá trong môi trường số',
        track: 'chung',
        lessons: [l('tin11_b9', 'Bài 9. Giao tiếp an toàn trên Internet')],
      },
      {
        id: 'tin11_cd4',
        title: 'Chủ đề 4. Giới thiệu các hệ cơ sở dữ liệu (CSDL & SQL)',
        track: 'chung',
        lessons: [
          l('tin11_b10', 'Bài 10. Lưu trữ dữ liệu và khai thác thông tin phục vụ quản lí'),
          l('tin11_b11', 'Bài 11. Cơ sở dữ liệu'),
          l('tin11_b12', 'Bài 12. Hệ quản trị cơ sở dữ liệu và hệ cơ sở dữ liệu'),
          l('tin11_b13', 'Bài 13. Cơ sở dữ liệu quan hệ'),
          l('tin11_b14', 'Bài 14. SQL – Ngôn ngữ truy vấn có cấu trúc'),
          l('tin11_b15', 'Bài 15. Bảo mật và an toàn hệ cơ sở dữ liệu'),
        ],
      },
      {
        id: 'tin11_cd5',
        title: 'Chủ đề 5. Hướng nghiệp với Tin học',
        track: 'chung',
        lessons: [l('tin11_b16', 'Bài 16. Công việc quản trị cơ sở dữ liệu')],
      },
      {
        id: 'tin11_cd6_ict',
        title: 'Chủ đề 6. Thực hành tạo và khai thác cơ sở dữ liệu',
        track: 'ict',
        lessons: [
          l('tin11_ict_b17', 'Bài 17. Quản trị cơ sở dữ liệu trên máy tính'),
          l('tin11_ict_b18', 'Bài 18. Thực hành xác định cấu trúc bảng và các trường khoá'),
          l('tin11_ict_b19', 'Bài 19. Thực hành tạo lập cơ sở dữ liệu và các bảng'),
          l('tin11_ict_b20', 'Bài 20. Thực hành tạo lập các bảng có khoá ngoài'),
          l('tin11_ict_b21', 'Bài 21. Thực hành cập nhật và truy xuất dữ liệu các bảng'),
          l('tin11_ict_b22', 'Bài 22. Thực hành cập nhật bảng dữ liệu có tham chiếu'),
          l('tin11_ict_b23', 'Bài 23. Thực hành truy xuất dữ liệu qua liên kết các bảng'),
          l('tin11_ict_b24', 'Bài 24. Thực hành sao lưu dữ liệu'),
        ],
      },
      {
        id: 'tin11_cd7_ict',
        title: 'Chủ đề 7. Phần mềm chỉnh sửa ảnh và làm video',
        track: 'ict',
        lessons: [
          l('tin11_ict_b25', 'Bài 25. Phần mềm chỉnh sửa ảnh'),
          l('tin11_ict_b26', 'Bài 26. Công cụ tinh chỉnh màu sắc và công cụ chọn'),
          l('tin11_ict_b27', 'Bài 27. Công cụ vẽ và một số ứng dụng'),
          l('tin11_ict_b28', 'Bài 28. Tạo ảnh động'),
          l('tin11_ict_b29', 'Bài 29. Khám phá phần mềm làm phim'),
          l('tin11_ict_b30', 'Bài 30. Biên tập phim'),
          l('tin11_ict_b31', 'Bài 31. Thực hành tạo phim hoạt hình'),
        ],
      },
    ],
    12: [
      {
        id: 'tin12_cd1',
        title: 'Chủ đề 1. Máy tính và xã hội tri thức (Trí tuệ nhân tạo)',
        track: 'chung',
        lessons: [
          l('tin12_b1', 'Bài 1. Làm quen với Trí tuệ nhân tạo'),
          l('tin12_b2', 'Bài 2. Trí tuệ nhân tạo trong khoa học và đời sống'),
        ],
      },
      {
        id: 'tin12_cd2',
        title: 'Chủ đề 2. Mạng máy tính và Internet',
        track: 'chung',
        lessons: [
          l('tin12_b3', 'Bài 3. Một số thiết bị mạng thông dụng'),
          l('tin12_b4', 'Bài 4. Giao thức mạng'),
          l('tin12_b5', 'Bài 5. Thực hành chia sẻ tài nguyên trên mạng'),
        ],
      },
      {
        id: 'tin12_cd3',
        title: 'Chủ đề 3. Đạo đức, pháp luật và văn hoá trong môi trường số',
        track: 'chung',
        lessons: [l('tin12_b6', 'Bài 6. Giao tiếp và ứng xử trong không gian mạng')],
      },
      {
        id: 'tin12_cd4',
        title: 'Chủ đề 4. Giải quyết vấn đề với sự trợ giúp của máy tính (HTML & CSS)',
        track: 'chung',
        lessons: [
          l('tin12_b7', 'Bài 7. HTML và cấu trúc trang web'),
          l('tin12_b8', 'Bài 8. Định dạng văn bản'),
          l('tin12_b9', 'Bài 9. Tạo danh sách, bảng'),
          l('tin12_b10', 'Bài 10. Tạo liên kết'),
          l('tin12_b11', 'Bài 11. Chèn tệp tin đa phương tiện và khung nội tuyến vào trang web'),
          l('tin12_b12', 'Bài 12. Tạo biểu mẫu'),
          l('tin12_b13', 'Bài 13. Khái niệm, vai trò của CSS'),
          l('tin12_b14', 'Bài 14. Định dạng văn bản bằng CSS'),
          l('tin12_b15', 'Bài 15. Tạo màu cho chữ và nền'),
          l('tin12_b16', 'Bài 16. Định dạng khung'),
          l('tin12_b17', 'Bài 17. Các mức ưu tiên của bộ chọn'),
          l('tin12_b18', 'Bài 18. Thực hành tổng hợp thiết kế trang web'),
        ],
      },
      {
        id: 'tin12_cd5',
        title: 'Chủ đề 5. Hướng nghiệp với Tin học',
        track: 'chung',
        lessons: [
          l('tin12_b19', 'Bài 19. Dịch vụ sửa chữa và bảo trì máy tính'),
          l('tin12_b20', 'Bài 20. Nhóm nghề quản trị thuộc ngành Công nghệ thông tin'),
          l('tin12_b21', 'Bài 21. Hội thảo hướng nghiệp'),
        ],
      },
      {
        id: 'tin12_cd6_ict',
        title: 'Chủ đề 6. Mạng máy tính và Internet (Mở rộng)',
        track: 'cs',
        lessons: [
          l('tin12_b22', 'Bài 22. Tìm hiểu thiết bị mạng'),
          l('tin12_b23', 'Bài 23. Đường truyền mạng và ứng dụng'),
          l('tin12_b24_cs', 'Bài 24. Sơ bộ về thiết kế mạng'),
        ],
      },
      {
        id: 'tin12_cd7_ict',
        title: 'Chủ đề 7. Ứng dụng tin học (Thiết kế trang web với phần mềm)',
        track: 'ict',
        lessons: [
          l('tin12_ict_b24', 'Bài 24. Xây dựng phần đầu trang web'),
          l('tin12_ict_b25', 'Bài 25. Xây dựng phần thân và chân trang web'),
          l('tin12_ict_b26', 'Bài 26. Liên kết và thanh điều hướng'),
          l('tin12_ict_b27', 'Bài 27. Biểu mẫu trên trang web'),
          l('tin12_ict_b28', 'Bài 28. Thực hành tổng hợp'),
        ],
      },
      {
        id: 'tin12_cd7_cs',
        title: 'Chủ đề 7. Giải quyết vấn đề với sự trợ giúp của máy tính (Học máy & KHDL)',
        track: 'cs',
        lessons: [
          l('tin12_cs_b25', 'Bài 25. Làm quen với học máy'),
          l('tin12_cs_b26', 'Bài 26. Làm quen với khoa học dữ liệu'),
          l('tin12_cs_b27', 'Bài 27. Máy tính và khoa học dữ liệu'),
          l('tin12_cs_b28', 'Bài 28. Thực hành trải nghiệm trích rút thông tin và tri thức'),
          l('tin12_cs_b29', 'Bài 29. Mô phỏng trong giải quyết vấn đề'),
          l('tin12_cs_b30', 'Bài 30. Ứng dụng mô phỏng trong giáo dục'),
        ],
      },
    ],
  },

  // =========================================================================
  // CÔNG NGHỆ CÔNG NGHIỆP (10: Thiết kế & CN | 11: Cơ khí | 12: Điện – Điện tử)
  // =========================================================================
  congnghe_cn: {
    10: [
      {
        id: 'cncn10_c1',
        title: 'Chương I. Đại cương về công nghệ',
        lessons: [
          l('cncn10_b1', 'Bài 1. Công nghệ và đời sống'),
          l('cncn10_b2', 'Bài 2. Hệ thống kĩ thuật'),
          l('cncn10_b3', 'Bài 3. Công nghệ phổ biến'),
          l('cncn10_b4', 'Bài 4. Một số công nghệ mới'),
          l('cncn10_b5', 'Bài 5. Đánh giá công nghệ'),
          l('cncn10_b6', 'Bài 6. Cách mạng công nghiệp'),
          l('cncn10_b7', 'Bài 7. Ngành nghề kĩ thuật, công nghệ'),
        ],
      },
      {
        id: 'cncn10_c2',
        title: 'Chương II. Vẽ kĩ thuật',
        lessons: [
          l('cncn10_b8', 'Bài 8. Bản vẽ kĩ thuật và tiêu chuẩn trình bày bản vẽ kĩ thuật'),
          l('cncn10_b9', 'Bài 9. Hình chiếu vuông góc'),
          l('cncn10_b10', 'Bài 10. Hình cắt và mặt cắt'),
          l('cncn10_b11', 'Bài 11. Hình chiếu trục đo'),
          l('cncn10_b12', 'Bài 12. Hình chiếu phối cảnh'),
          l('cncn10_b13', 'Bài 13. Biểu diễn quy ước ren'),
          l('cncn10_b14', 'Bài 14. Bản vẽ cơ khí'),
          l('cncn10_b15', 'Bài 15. Bản vẽ xây dựng'),
          l('cncn10_b16', 'Bài 16. Vẽ kĩ thuật với sự trợ giúp của máy tính'),
        ],
      },
      {
        id: 'cncn10_c3',
        title: 'Chương III. Thiết kế kĩ thuật',
        lessons: [
          l('cncn10_b17', 'Bài 17. Khái quát về thiết kế kĩ thuật'),
          l('cncn10_b18', 'Bài 18. Quy trình thiết kế kĩ thuật'),
          l('cncn10_b19', 'Bài 19. Những yếu tố ảnh hưởng đến thiết kế kĩ thuật'),
          l('cncn10_b20', 'Bài 20. Nguyên tắc thiết kế kĩ thuật'),
          l('cncn10_b21', 'Bài 21. Phương pháp, phương tiện hỗ trợ thiết kế kĩ thuật'),
        ],
      },
    ],
    11: [
      {
        id: 'cncn11_c1',
        title: 'Chương I. Giới thiệu chung về cơ khí chế tạo',
        lessons: [
          l('cncn11_b1', 'Bài 1. Khái quát về cơ khí chế tạo'),
          l('cncn11_b2', 'Bài 2. Ngành nghề trong lĩnh vực cơ khí chế tạo'),
        ],
      },
      {
        id: 'cncn11_c2',
        title: 'Chương II. Vật liệu cơ khí',
        lessons: [
          l('cncn11_b3', 'Bài 3. Tổng quan về vật liệu cơ khí'),
          l('cncn11_b4', 'Bài 4. Vật liệu kim loại và hợp kim'),
          l('cncn11_b5', 'Bài 5. Vật liệu phi kim loại'),
          l('cncn11_b6', 'Bài 6. Vật liệu mới'),
        ],
      },
      {
        id: 'cncn11_c3',
        title: 'Chương III. Các phương pháp gia công cơ khí',
        lessons: [
          l('cncn11_b7', 'Bài 7. Khái quát về gia công cơ khí'),
          l('cncn11_b8', 'Bài 8. Một số phương pháp gia công cơ khí'),
          l('cncn11_b9', 'Bài 9. Quy trình công nghệ gia công chi tiết'),
        ],
      },
      {
        id: 'cncn11_c4',
        title: 'Chương IV. Sản xuất cơ khí',
        lessons: [
          l('cncn11_b11', 'Bài 11. Quá trình sản xuất cơ khí'),
          l('cncn11_b12', 'Bài 12. Dây chuyền sản xuất tự động với sự tham gia của robot'),
          l('cncn11_b13', 'Bài 13. Tự động hoá quá trình sản xuất dưới tác động của cách mạng công nghiệp 4.0'),
          l('cncn11_b14', 'Bài 14. An toàn lao động và bảo vệ môi trường trong sản xuất cơ khí'),
        ],
      },
      {
        id: 'cncn11_c5',
        title: 'Chương V–VII. Cơ khí động lực, Động cơ đốt trong & Ô tô',
        lessons: [
          l('cncn11_b15', 'Bài 15. Khái quát về cơ khí động lực'),
          l('cncn11_b17', 'Bài 17. Đại cương về động cơ đốt trong'),
          l('cncn11_b18', 'Bài 18. Nguyên lí làm việc của động cơ đốt trong'),
          l('cncn11_b19', 'Bài 19. Các cơ cấu trong động cơ đốt trong'),
          l('cncn11_b20', 'Bài 20. Các hệ thống trong động cơ đốt trong'),
          l('cncn11_b21', 'Bài 21. Khái quát chung về ô tô'),
          l('cncn11_b22', 'Bài 22. Hệ thống truyền lực'),
          l('cncn11_b25', 'Bài 25. Hệ thống phanh và an toàn khi tham gia giao thông'),
        ],
      },
    ],
    12: [
      {
        id: 'cncn12_c1',
        title: 'Chương 1. Giới thiệu chung về kĩ thuật điện',
        lessons: [
          l('cncn12_b1', 'Bài 1. Giới thiệu tổng quan về kĩ thuật điện'),
          l('cncn12_b2', 'Bài 2. Ngành nghề trong lĩnh vực kĩ thuật điện'),
        ],
      },
      {
        id: 'cncn12_c2',
        title: 'Chương 2. Hệ thống điện quốc gia',
        lessons: [
          l('cncn12_b3', 'Bài 3. Mạch điện xoay chiều ba pha'),
          l('cncn12_b4', 'Bài 4. Hệ thống điện quốc gia'),
          l('cncn12_b5', 'Bài 5. Sản xuất điện năng'),
          l('cncn12_b6', 'Bài 6. Mạng điện sản xuất quy mô nhỏ'),
          l('cncn12_b7', 'Bài 7. Mạng điện hạ áp dùng trong sinh hoạt'),
        ],
      },
      {
        id: 'cncn12_c3',
        title: 'Chương 3. Hệ thống điện trong gia đình',
        lessons: [
          l('cncn12_b8', 'Bài 8. Hệ thống điện trong gia đình'),
          l('cncn12_b9', 'Bài 9. Thiết bị điện trong hệ thống điện gia đình'),
          l('cncn12_b10', 'Bài 10. Thiết kế và lắp đặt mạch điện điều khiển trong gia đình'),
        ],
      },
      {
        id: 'cncn12_c4',
        title: 'Chương 4. An toàn và tiết kiệm điện năng',
        lessons: [
          l('cncn12_b11', 'Bài 11. An toàn điện'),
          l('cncn12_b12', 'Bài 12. Tiết kiệm điện năng'),
        ],
      },
      {
        id: 'cncn12_c5',
        title: 'Chương 5. Giới thiệu chung về kĩ thuật điện tử',
        lessons: [
          l('cncn12_b13', 'Bài 13. Khái quát về kĩ thuật điện tử'),
          l('cncn12_b14', 'Bài 14. Ngành nghề và dịch vụ trong lĩnh vực kĩ thuật điện tử'),
        ],
      },
      {
        id: 'cncn12_c6',
        title: 'Chương 6. Linh kiện điện tử',
        lessons: [
          l('cncn12_b15', 'Bài 15. Điện trở, tụ điện và cuộn cảm'),
          l('cncn12_b16', 'Bài 16. Diode, transistor và mạch tích hợp IC'),
          l('cncn12_b17', 'Bài 17. Thực hành: Mạch phát hiện dòng điện xoay chiều trong dây dẫn'),
        ],
      },
      {
        id: 'cncn12_c7',
        title: 'Chương 7. Điện tử tương tự',
        lessons: [
          l('cncn12_b18', 'Bài 18. Giới thiệu về điện tử tương tự'),
          l('cncn12_b19', 'Bài 19. Khuếch đại thuật toán'),
          l('cncn12_b20', 'Bài 20. Thực hành: Mạch khuếch đại đảo'),
        ],
      },
      {
        id: 'cncn12_c8',
        title: 'Chương 8. Điện tử số',
        lessons: [
          l('cncn12_b21', 'Bài 21. Tín hiệu số và cổng logic cơ bản'),
          l('cncn12_b22', 'Bài 22. Mạch điện tử số cơ bản'),
          l('cncn12_b23', 'Bài 23. Thực hành: Khảo sát mạch điện tử số cơ bản'),
        ],
      },
      {
        id: 'cncn12_c9',
        title: 'Chương 9. Vi điều khiển',
        lessons: [
          l('cncn12_b24', 'Bài 24. Giới thiệu về vi điều khiển'),
          l('cncn12_b25', 'Bài 25. Thực hành: Lập trình vi điều khiển điều khiển thiết bị ngoại vi'),
        ],
      },
    ],
  },

  // =========================================================================
  // CÔNG NGHỆ NÔNG NGHIỆP (10: Trồng trọt | 11: Chăn nuôi | 12: Lâm nghiệp – Thuỷ sản)
  // =========================================================================
  congnghe_nn: {
    10: [
      {
        id: 'cnnn10_c1',
        title: 'Chương I. Giới thiệu chung về trồng trọt',
        lessons: [
          l('cnnn10_b1', 'Bài 1. Giới thiệu về trồng trọt'),
          l('cnnn10_b2', 'Bài 2. Cây trồng và các yếu tố chính trong trồng trọt'),
        ],
      },
      {
        id: 'cnnn10_c2',
        title: 'Chương II. Đất trồng',
        lessons: [
          l('cnnn10_b3', 'Bài 3. Giới thiệu về đất trồng'),
          l('cnnn10_b4', 'Bài 4. Sử dụng, cải tạo và bảo vệ đất trồng'),
          l('cnnn10_b5', 'Bài 5. Giá thể trồng cây'),
          l('cnnn10_b6', 'Bài 6. Thực hành: Xác định độ chua và độ mặn của đất'),
        ],
      },
      {
        id: 'cnnn10_c3',
        title: 'Chương III. Phân bón',
        lessons: [
          l('cnnn10_b7', 'Bài 7. Giới thiệu về phân bón'),
          l('cnnn10_b8', 'Bài 8. Sử dụng và bảo quản phân bón'),
          l('cnnn10_b9', 'Bài 9. Sử dụng công nghệ vi sinh trong sản xuất phân bón'),
        ],
      },
      {
        id: 'cnnn10_c4',
        title: 'Chương IV. Công nghệ giống cây trồng',
        lessons: [
          l('cnnn10_b11', 'Bài 11. Khái niệm và vai trò của giống cây trồng'),
          l('cnnn10_b12', 'Bài 12. Một số phương pháp chọn, tạo giống cây trồng'),
          l('cnnn10_b13', 'Bài 13. Nhân giống cây trồng'),
        ],
      },
      {
        id: 'cnnn10_c5',
        title: 'Chương V. Phòng trừ sâu, bệnh hại cây trồng',
        lessons: [
          l('cnnn10_b15', 'Bài 15. Sâu, bệnh hại cây trồng và ý nghĩa của việc phòng trừ'),
          l('cnnn10_b16', 'Bài 16. Một số sâu hại cây trồng thường gặp và biện pháp phòng trừ'),
          l('cnnn10_b17', 'Bài 17. Một số bệnh hại cây trồng thường gặp và biện pháp phòng trừ'),
          l('cnnn10_b18', 'Bài 18. Ứng dụng công nghệ vi sinh trong phòng trừ sâu, bệnh hại'),
        ],
      },
      {
        id: 'cnnn10_c6',
        title: 'Chương VI–VIII. Kĩ thuật trồng trọt, Công nghệ cao & Bảo vệ môi trường',
        lessons: [
          l('cnnn10_b19', 'Bài 19. Quy trình trồng trọt và cơ giới hoá trong trồng trọt'),
          l('cnnn10_b20', 'Bài 20. Công nghệ cao trong thu hoạch và bảo quản sản phẩm trồng trọt'),
          l('cnnn10_b22', 'Bài 22. Nhập môn trồng trọt công nghệ cao'),
          l('cnnn10_b23', 'Bài 23. Một số công nghệ cao phổ biến trong trồng trọt'),
          l('cnnn10_b25', 'Bài 25. Bảo vệ môi trường trong trồng trọt'),
        ],
      },
    ],
    11: [
      {
        id: 'cnnn11_c1',
        title: 'Chương I. Giới thiệu chung về chăn nuôi',
        lessons: [
          l('cnnn11_b1', 'Bài 1. Vai trò và triển vọng của chăn nuôi'),
          l('cnnn11_b2', 'Bài 2. Vật nuôi và phương thức chăn nuôi'),
        ],
      },
      {
        id: 'cnnn11_c2',
        title: 'Chương II. Công nghệ giống vật nuôi',
        lessons: [
          l('cnnn11_b3', 'Bài 3. Khái niệm, vai trò của giống trong chăn nuôi'),
          l('cnnn11_b4', 'Bài 4. Chọn giống vật nuôi'),
          l('cnnn11_b5', 'Bài 5. Nhân giống vật nuôi'),
          l('cnnn11_b6', 'Bài 6. Ứng dụng công nghệ sinh học trong chọn và nhân giống vật nuôi'),
        ],
      },
      {
        id: 'cnnn11_c3',
        title: 'Chương III. Công nghệ thức ăn chăn nuôi',
        lessons: [
          l('cnnn11_b7', 'Bài 7. Thức ăn và nhu cầu dinh dưỡng của vật nuôi'),
          l('cnnn11_b8', 'Bài 8. Sản xuất và chế biến thức ăn chăn nuôi'),
          l('cnnn11_b9', 'Bài 9. Bảo quản thức ăn chăn nuôi'),
        ],
      },
      {
        id: 'cnnn11_c4',
        title: 'Chương IV. Phòng, trị bệnh cho vật nuôi',
        lessons: [
          l('cnnn11_b11', 'Bài 11. Vai trò của phòng, trị bệnh trong chăn nuôi'),
          l('cnnn11_b12', 'Bài 12. Một số bệnh phổ biến ở lợn và biện pháp phòng, trị'),
          l('cnnn11_b13', 'Bài 13. Một số bệnh phổ biến ở gia cầm và biện pháp phòng, trị'),
          l('cnnn11_b14', 'Bài 14. Một số bệnh phổ biến ở trâu, bò và biện pháp phòng, trị'),
          l('cnnn11_b15', 'Bài 15. Ứng dụng công nghệ sinh học trong phòng, trị bệnh vật nuôi'),
        ],
      },
      {
        id: 'cnnn11_c5',
        title: 'Chương V. Công nghệ chăn nuôi',
        lessons: [
          l('cnnn11_b16', 'Bài 16. Chuồng nuôi và biện pháp vệ sinh trong chăn nuôi'),
          l('cnnn11_b17', 'Bài 17. Nuôi dưỡng và chăm sóc vật nuôi'),
          l('cnnn11_b18', 'Bài 18. Chăn nuôi theo tiêu chuẩn VietGAP'),
          l('cnnn11_b19', 'Bài 19. Chăn nuôi công nghệ cao'),
          l('cnnn11_b20', 'Bài 20. Bảo quản và chế biến sản phẩm chăn nuôi'),
          l('cnnn11_b22', 'Bài 22. Xử lí chất thải chăn nuôi'),
        ],
      },
    ],
    12: [
      {
        id: 'cnnn12_c1',
        title: 'Chương 1. Giới thiệu chung về lâm nghiệp',
        lessons: [
          l('cnnn12_b1', 'Bài 1. Vai trò và triển vọng của lâm nghiệp'),
          l('cnnn12_b2', 'Bài 2. Các hoạt động lâm nghiệp cơ bản và nguyên nhân chủ yếu làm suy thoái tài nguyên rừng'),
        ],
      },
      {
        id: 'cnnn12_c2',
        title: 'Chương 2. Trồng và chăm sóc rừng',
        lessons: [
          l('cnnn12_b3', 'Bài 3. Vai trò, nhiệm vụ của trồng và chăm sóc rừng'),
          l('cnnn12_b4', 'Bài 4. Quy luật sinh trưởng và phát triển của cây rừng'),
          l('cnnn12_b5', 'Bài 5. Kĩ thuật trồng và chăm sóc rừng'),
        ],
      },
      {
        id: 'cnnn12_c3',
        title: 'Chương 3. Bảo vệ và khai thác tài nguyên rừng bền vững',
        lessons: [
          l('cnnn12_b6', 'Bài 6. Ý nghĩa, nhiệm vụ, thực trạng của việc bảo vệ và khai thác rừng'),
          l('cnnn12_b7', 'Bài 7. Biện pháp bảo vệ và khai thác tài nguyên rừng'),
        ],
      },
      {
        id: 'cnnn12_c4',
        title: 'Chương 4. Giới thiệu chung về thuỷ sản',
        lessons: [
          l('cnnn12_b8', 'Bài 8. Vai trò và triển vọng của thuỷ sản'),
          l('cnnn12_b9', 'Bài 9. Các nhóm thuỷ sản và một số phương thức nuôi phổ biến'),
        ],
      },
      {
        id: 'cnnn12_c5',
        title: 'Chương 5. Môi trường nuôi thuỷ sản',
        lessons: [
          l('cnnn12_b10', 'Bài 10. Giới thiệu về môi trường nuôi thuỷ sản'),
          l('cnnn12_b11', 'Bài 11. Quản lí môi trường nuôi thuỷ sản'),
          l('cnnn12_b12', 'Bài 12. Biện pháp xử lí môi trường nuôi thuỷ sản'),
        ],
      },
      {
        id: 'cnnn12_c6',
        title: 'Chương 6. Công nghệ giống thuỷ sản',
        lessons: [
          l('cnnn12_b13', 'Bài 13. Vai trò của giống thuỷ sản'),
          l('cnnn12_b14', 'Bài 14. Sinh sản của cá và tôm'),
          l('cnnn12_b15', 'Bài 15. Ứng dụng công nghệ sinh học trong chọn và nhân giống thuỷ sản'),
        ],
      },
      {
        id: 'cnnn12_c7',
        title: 'Chương 7. Công nghệ thức ăn thuỷ sản',
        lessons: [
          l('cnnn12_b16', 'Bài 16. Thức ăn thuỷ sản'),
          l('cnnn12_b17', 'Bài 17. Phương pháp bảo quản và chế biến thức ăn thuỷ sản'),
          l('cnnn12_b18', 'Bài 18. Ứng dụng công nghệ sinh học trong bảo quản, chế biến thức ăn thuỷ sản'),
        ],
      },
      {
        id: 'cnnn12_c8',
        title: 'Chương 8. Công nghệ nuôi thuỷ sản',
        lessons: [
          l('cnnn12_b19', 'Bài 19. Công nghệ nuôi một số loài thuỷ sản phổ biến ở Việt Nam'),
          l('cnnn12_b20', 'Bài 20. Nuôi thuỷ sản theo tiêu chuẩn VietGAP'),
          l('cnnn12_b21', 'Bài 21. Một số ứng dụng công nghệ cao trong nuôi thuỷ sản'),
          l('cnnn12_b22', 'Bài 22. Bảo quản và chế biến sản phẩm thuỷ sản'),
        ],
      },
      {
        id: 'cnnn12_c9',
        title: 'Chương 9. Phòng, trị bệnh thuỷ sản',
        lessons: [
          l('cnnn12_b23', 'Bài 23. Vai trò của phòng, trị bệnh thuỷ sản'),
          l('cnnn12_b24', 'Bài 24. Một số bệnh thuỷ sản phổ biến và biện pháp phòng, trị'),
          l('cnnn12_b25', 'Bài 25. Ứng dụng công nghệ sinh học trong phòng, trị bệnh thuỷ sản'),
        ],
      },
      {
        id: 'cnnn12_c10',
        title: 'Chương 10. Bảo vệ và khai thác nguồn lợi thuỷ sản',
        lessons: [
          l('cnnn12_b26', 'Bài 26. Bảo vệ nguồn lợi thuỷ sản'),
          l('cnnn12_b27', 'Bài 27. Khai thác nguồn lợi thuỷ sản'),
        ],
      },
    ],
  },
};

export function getCurriculumForSubjectAndGrade(
  subjectId: SubjectId,
  grade: GradeLevel
): CurriculumTopic[] {
  return KNTT_CURRICULUM[subjectId]?.[grade] || [];
}

export function getGradeBookSubtitle(subjectId: SubjectId, grade: GradeLevel): string {
  if (subjectId === 'tienganh') {
    return `Global Success ${grade} (Kết nối tri thức)`;
  }
  if (subjectId === 'congnghe_cn') {
    if (grade === 10) return 'Công nghệ 10 – Thiết kế và công nghệ (KNTT)';
    if (grade === 11) return 'Công nghệ 11 – Công nghệ cơ khí (KNTT)';
    return 'Công nghệ 12 – Công nghệ Điện – Điện tử (KNTT)';
  }
  if (subjectId === 'congnghe_nn') {
    if (grade === 10) return 'Công nghệ 10 – Công nghệ trồng trọt (KNTT)';
    if (grade === 11) return 'Công nghệ 11 – Công nghệ chăn nuôi (KNTT)';
    return 'Công nghệ 12 – Lâm nghiệp – Thuỷ sản (KNTT)';
  }
  return `SGK Lớp ${grade} – Kết nối tri thức với cuộc sống`;
}

export function getTotalLessonsCount(topics: CurriculumTopic[]): number {
  return topics.reduce((sum, topic) => sum + topic.lessons.length, 0);
}
