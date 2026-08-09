/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Printer, 
  Sparkles, 
  Trash2, 
  Info, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  User, 
  FileText,
  AlertCircle,
  Clock,
  Shield,
  HelpCircle,
  Upload,
  X,
  FileCheck
} from 'lucide-react';

// تابع کمکی برای تبدیل ارقام فارسی و عربی به انگلیسی و فیلتر کردن تمامی کاراکترهای غیرعددی
const sanitizeNumberInput = (value: string): string => {
  return value
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48))
    .replace(/[^0-9]/g, '');
};

// تابع برای تبدیل اعداد فارسی/عربی به انگلیسی
const toEnglishDigits = (str: string): string => {
  return str
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48));
};

// تابع برای تبدیل اعداد انگلیسی به فارسی
const toPersianDigits = (str: string | number): string => {
  const farsiDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.toString().replace(/\d/g, (x) => farsiDigits[parseInt(x)]);
};

export default function App() {
  // مشخصات درمانگر
  const [formData, setFormData] = useState({
    gender: 'خانم/آقای',
    name: '',
    fatherName: '',
    nationalId: '',
    systemId: '',
    phone: '',
    email: '',
    address: '',
    sheba: '',
    signDate: '',
  });

  // وضعیت نمایش راهنمای پرینت
  const [showGuide, setShowGuide] = useState(true);
  // وضعیت نمایش پنل دستیار تکمیل فرم
  const [showAssistant, setShowAssistant] = useState(true);

  // وضعیت پذیرش آیین‌نامه انضباطی
  const [acceptedDiscipline, setAcceptedDiscipline] = useState(false);

  // تصویر امضا و اثر انگشت درمانگر
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // منطق آپلود عکس امضا
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSignatureImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSignatureImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // پر کردن فرم با اطلاعات نمونه جهت تست آسان پرینت و PDF
  const fillSampleData = () => {
    setFormData({
      gender: 'خانم',
      name: 'دکتر مریم سجادی',
      fatherName: 'امیرحسین',
      nationalId: '0018947253',
      systemId: '45129-ر',
      phone: '09123456789',
      email: 'sajjadi@example.com',
      address: 'تهران، خیابان ولیعصر، بالاتر از میدان ونک، کوچه شریفی، پلاک ۱۲، واحد ۴',
      sheba: '540120000000001234567890',
      signDate: '۱۴۰۵/۰۵/۲۵',
    });
    setSignatureImage('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><path d="M20 50 Q 50 10, 80 50 T 140 50" fill="none" stroke="%230d9488" stroke-width="3"/></svg>');
  };

  // پاک کردن اطلاعات فرم
  const clearForm = () => {
    setFormData({
      gender: 'خانم/آقای',
      name: '',
      fatherName: '',
      nationalId: '',
      systemId: '',
      phone: '',
      email: '',
      address: '',
      sheba: '',
      signDate: '',
    });
    setSignatureImage(null);
  };

  // چک کردن کامل بودن تمامی اطلاعات فرم و تصویر امضا
  const isFormValid = Boolean(
    formData.name.trim() !== '' &&
    formData.fatherName.trim() !== '' &&
    formData.nationalId.trim().length === 10 &&
    formData.systemId.trim() !== '' &&
    formData.phone.trim() !== '' &&
    formData.email.trim() !== '' &&
    formData.sheba.trim().length === 24 &&
    formData.address.trim() !== '' &&
    formData.signDate.trim() !== '' &&
    signatureImage !== null
  );

  // تابع پرینت بومی مرورگر
  const handlePrint = () => {
    window.print();
  };

  // محاسبات مربوط به بخش انتخاب تاریخ شمسی
  const parsedDate = toEnglishDigits(formData.signDate || '');
  const parts = parsedDate.includes('/') ? parsedDate.split('/') : ['', '', ''];
  const currentYear = parts[0] || '';
  const currentMonth = parts[1] || '';
  const currentDay = parts[2] || '';

  const handleDateChange = (type: 'year' | 'month' | 'day', val: string) => {
    const pDate = toEnglishDigits(formData.signDate || '');
    const pParts = pDate.includes('/') ? pDate.split('/') : ['', '', ''];
    let y = pParts[0] || '۱۴۰۵'; // مقدار پیش‌فرض سال
    let m = pParts[1] || '۰۵';   // مقدار پیش‌فرض ماه
    let d = pParts[2] || '۲۵';   // مقدار پیش‌فرض روز

    // تبدیل مقادیر پیش‌فرض به انگلیسی برای محاسبات یکنواخت
    y = toEnglishDigits(y);
    m = toEnglishDigits(m).padStart(2, '0');
    d = toEnglishDigits(d).padStart(2, '0');

    if (type === 'year') y = val;
    if (type === 'month') m = val.padStart(2, '0');
    if (type === 'day') d = val.padStart(2, '0');

    const formattedEnglish = `${y}/${m}/${d}`;
    const formattedPersian = toPersianDigits(formattedEnglish);
    setFormData((prev) => ({ ...prev, signDate: formattedPersian }));
  };

  return (
    <div className="min-h-screen bg-[#F2F1ED] py-4 sm:py-6 px-2.5 sm:px-4 md:px-8 text-stone-800 dir-rtl select-text">
      
      {/* هدر بالایی و کنترل پنل - در پرینت پنهان می‌شود */}
      <div className="no-print max-w-[900px] mx-auto mb-4 sm:mb-6">
        <header className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-stone-200">
          <div className="flex items-center gap-3">
            <img 
              src="/assets/images/panah_logo_light.webp" 
              alt="پناه | Panah" 
              className="h-[50px] sm:h-[60px] w-auto object-contain"
            />
            <div>
              <p className="text-xs text-stone-500 m-0">سامانه قراردادهای پلتفرم پناه - ویرایش تعاملی و نسخه PDF</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-semibold text-stone-600">نسخه ۱.۰.۴</div>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 bg-[#0d9488] hover:bg-[#0b7a70] text-white font-bold py-2 px-4 rounded-lg cursor-pointer shadow-lg shadow-teal-700/10 transition-all hover:-translate-y-0.5 active:translate-y-0 text-xs"
              id="print-btn-top"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>چاپ و خروجی PDF</span>
            </button>
          </div>
        </header>

        {/* دکمه باز و بسته کردن دستیار فرم */}
        <div className="flex justify-end mt-3 sm:mt-4">
          <button 
            onClick={() => setShowAssistant(!showAssistant)}
            className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-[#0d9488] bg-stone-200/40 hover:bg-stone-200/70 px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
          >
            {showAssistant ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{showAssistant ? "پنهان کردن فرم مشخصات" : "نمایش فرم مشخصات"}</span>
          </button>
        </div>

        {/* پنل تکمیل مشخصات */}
        <AnimatePresence>
          {showAssistant && (
            <motion.div 
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <form id="contractForm" onSubmit={(e) => e.preventDefault()} className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-stone-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-stone-100">
                  <div className="flex items-center gap-2">
                    <User className="w-5 h-5 text-[#0d9488]" />
                    <h3 className="font-bold text-stone-900 text-sm">تکمیل مشخصات درمانگر</h3>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      type="button"
                      onClick={fillSampleData}
                      className="flex items-center gap-1 text-xs font-semibold text-[#0d9488] bg-[#0d9488]/10 hover:bg-[#0d9488]/20 px-2.5 sm:px-3 py-1.5 rounded-lg cursor-pointer transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>تکمیل با اطلاعات تست</span>
                    </button>
                    <button 
                      type="button"
                      onClick={clearForm}
                      className="flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 sm:px-3 py-1.5 rounded-lg cursor-pointer transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>پاک کردن فرم</span>
                    </button>
                  </div>
                </div>

                {/* فرم فیلدها */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">جنسیت</label>
                    <select
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    >
                      <option value="خانم/آقای">انتخاب جنسیت</option>
                      <option value="خانم">خانم</option>
                      <option value="آقا">آقا</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-stone-500 font-semibold mb-1">نام و نام خانوادگی درمانگر</label>
                    <input
                      id="full_name"
                      type="text"
                      placeholder="مثال: دکتر مریم سجادی"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">نام پدر</label>
                    <input
                      type="text"
                      placeholder="مثال: امیرحسین"
                      value={formData.fatherName}
                      onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">کد ملی (۱۰ رقم)</label>
                    <input
                      id="national_id"
                      type="text"
                      maxLength={10}
                      placeholder="مثال: 0018947253"
                      value={formData.nationalId}
                      onChange={(e) => setFormData({ ...formData, nationalId: sanitizeNumberInput(e.target.value) })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-center font-mono focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">شماره نظام روانشناسی</label>
                    <input
                      type="text"
                      placeholder="مثال: 45129-ر (یا بنویسید ندارد)"
                      value={formData.systemId}
                      onChange={(e) => setFormData({ ...formData, systemId: e.target.value })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-center focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">شماره همراه</label>
                    <input
                      id="phone"
                      type="text"
                      placeholder="مثال: 09123456789"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-center font-mono focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">پست الکترونیکی (ایمیل)</label>
                    <input
                      id="email"
                      type="email"
                      placeholder="example@mail.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">شماره شبا (بدون IR)</label>
                    <input
                      type="text"
                      maxLength={24}
                      placeholder="مثال: 540120000000001234567890"
                      value={formData.sheba}
                      onChange={(e) => setFormData({ ...formData, sheba: sanitizeNumberInput(e.target.value) })}
                      className={`w-full bg-stone-50 border rounded-lg px-3 py-2 text-xs text-center font-mono focus:outline-none font-semibold ${
                        formData.sheba && formData.sheba.length !== 24
                          ? 'border-red-500 text-red-600 focus:border-red-500 focus:ring-1 focus:ring-red-500/30'
                          : 'border-stone-200 focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30'
                      }`}
                    />
                    {formData.sheba && formData.sheba.length !== 24 && (
                      <p className="text-[11px] text-red-500 mt-1 font-sans text-right">
                        شماره شبا باید دقیقاً ۲۴ رقم باشد (تعداد ارقام فعلی: {toPersianDigits(formData.sheba.length)})
                      </p>
                    )}
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-stone-500 font-semibold mb-1">آدرس دقیق محل سکونت / کلینیک</label>
                    <input
                      type="text"
                      placeholder="مثال: تهران، خیابان ولیعصر، بالاتر از میدان ونک، کوچه شریفی، پلاک ۱۲، واحد ۴"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-500 font-semibold mb-1">تاریخ امضای قرارداد (روز / ماه / سال)</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {/* انتخاب روز */}
                      <div>
                        <select
                          value={currentDay}
                          onChange={(e) => handleDateChange('day', e.target.value)}
                          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-1.5 py-2 text-xs text-center focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold cursor-pointer"
                        >
                          <option value="">روز</option>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
                            const dStr = d.toString().padStart(2, '0');
                            return (
                              <option key={dStr} value={dStr}>
                                {toPersianDigits(dStr)}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* انتخاب ماه */}
                      <div>
                        <select
                          value={currentMonth}
                          onChange={(e) => handleDateChange('month', e.target.value)}
                          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-1.5 py-2 text-xs text-center focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold cursor-pointer"
                        >
                          <option value="">ماه</option>
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                            const mStr = m.toString().padStart(2, '0');
                            return (
                              <option key={mStr} value={mStr}>
                                {toPersianDigits(mStr)}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* انتخاب سال */}
                      <div>
                        <select
                          value={currentYear}
                          onChange={(e) => handleDateChange('year', e.target.value)}
                          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-1.5 py-2 text-xs text-center focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]/30 font-semibold cursor-pointer"
                        >
                          <option value="">سال</option>
                          {Array.from({ length: 11 }, (_, i) => 1400 + i).map((y) => (
                            <option key={y} value={y.toString()}>
                              {toPersianDigits(y.toString())}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-stone-100 flex justify-end gap-3">
                  <button
                    type="submit"
                    id="submitBtn"
                    disabled={!isFormValid}
                    className={`font-bold py-2.5 px-6 rounded-xl transition-all text-xs ${
                      isFormValid
                        ? 'bg-[#0d9488] hover:bg-[#0b7a70] text-white shadow-md cursor-pointer'
                        : 'bg-stone-200 text-stone-400 cursor-not-allowed border border-stone-300'
                    }`}
                  >
                    ارسال قرارداد
                  </button>
                  <button
                    type="button"
                    id="downloadPdfBtn"
                    style={{ display: 'none' }}
                    className="bg-stone-800 hover:bg-stone-900 text-white font-bold py-2.5 px-6 rounded-xl shadow-md transition-all text-xs cursor-pointer"
                  >
                    دانلود PDF
                  </button>
                </div>

              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* کادر راهنمای چاپ کامل PDF */}
        <div className="mt-4 bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
          <button 
            onClick={() => setShowGuide(!showGuide)}
            className="w-full flex items-center justify-between p-4 font-bold text-stone-800 hover:bg-stone-50 cursor-pointer transition-colors text-sm"
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#0d9488]" />
              <span>💡 راهنمای تنظیم مرورگر برای دریافت PDF بدون نقص (بسیار مهم)</span>
            </div>
            {showGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          
          <AnimatePresence>
            {showGuide && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
              >
                <div className="px-5 pb-5 pt-1 text-xs text-stone-600 border-t border-stone-100 space-y-2.5 leading-relaxed bg-stone-50/50">
                  <p className="m-0">
                    برای اینکه PDF خروجی شما کاملاً شبیه به نسخه طراحی شده باشد و پس‌زمینه‌ها، رنگ‌ها و حاشیه‌ها بدون به‌هم‌ریختگی پرینت شوند، پس از کلیک روی دکمه <strong>«چاپ و خروجی PDF»</strong>، تنظیمات زیر را در پنجره پرینت مرورگر خود بررسی کنید:
                  </p>
                  <ul className="list-decimal pr-5 space-y-1 text-stone-700 font-medium">
                    <li>گزینه <span className="text-[#0d9488]">Background graphics</span> (چاپ گرافیک پس‌زمینه) حتماً <strong>فعال (تیک‌دار)</strong> باشد.</li>
                    <li>گزینه <span className="text-[#0d9488]">Margins</span> (حاشیه‌ها) را روی حالت <strong>Default</strong> یا <strong>None</strong> بگذارید.</li>
                    <li>گزینه <span className="text-[#0d9488]">Headers and footers</span> (سربرگ و پاورقی مرورگر) را <strong>غیرفعال (بدون تیک)</strong> کنید تا آدرس وبسایت و تاریخ در حاشیه کاغذ چاپ نشوند.</li>
                    <li>گزینه <span className="text-[#0d9488]">Layout</span> روی حالت <strong>Portrait</strong> (عمودی) قرار داشته باشد.</li>
                  </ul>
                  <div className="p-2.5 bg-[#0d9488]/10 rounded-lg text-[#0b7a70] text-[11px] font-semibold flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>کدهای پرینت اختصاصی (Print CSS) ما به‌طور خودکار حاشیه‌ها را تراز کرده و مانع چسبیدن کلمات به لبه کاغذ می‌شوند.</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* =========================================
         برگه اصلی قرارداد (A4 Sheet Simulation)
         ========================================= */}
      <main className="print-container relative overflow-hidden max-w-[900px] mx-auto bg-white p-4 sm:p-8 md:p-14 rounded-2xl shadow-[0_20px_25px_-5px_rgba(0,0,0,0.05),_0_10px_10px_-5px_rgba(0,0,0,0.02)] border border-stone-200/80 print:border-0 print:shadow-none print:p-0">
        
        {/* واترمارک مدرن پناه در پس‌زمینه سند */}
        <div className="watermark" aria-hidden="true">PANAH</div>

        {/* عنوان سند */}
        <h1 className="relative z-10 text-center text-[#0d9488] text-lg sm:text-xl md:text-2xl font-black pb-3.5 sm:pb-5 mb-6 sm:mb-8 border-b-2 border-stone-200 leading-snug sm:leading-normal">
          قرارداد همکاری حرفه‌ای درمانگر با پلتفرم پناه
        </h1>

        {/* =========================================
           بخش خلاصه قرارداد (ویژه‌ی مطالعه اجمالی)
           ========================================= */}
        <div className="page-break-inside-avoid summary-box bg-[#0d9488]/5 border-r-4 border-[#0d9488] p-3.5 sm:p-6 rounded-xl mb-6 sm:mb-8 relative z-10">
          <h3 className="text-[#0d9488] font-extrabold text-sm sm:text-base md:text-lg m-0 mb-2.5 sm:mb-3 flex items-center gap-2">
            <span>📑 خلاصه سریع قرارداد (برای مطالعه اجمالی)</span>
          </h3>
          <ul className="list-disc pr-4 sm:pr-5 space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-stone-700 leading-relaxed font-medium">
            <li><strong>موضوع:</strong> همکاری جهت ارائه خدمات مشاوره. پناه واسطه معرفی مراجع است و مسئولیت علمی و درمانی کاملاً با درمانگر است.</li>
            <li><strong>مدت زمان:</strong> یک ساله (با قابلیت تمدید خودکار).</li>
            <li><strong>امور مالی:</strong> کسر ۲۰٪ کمیسیون پناه + ۲٪ مالیات از مبلغ هر جلسه. تسویه تا دهم هر ماه انجام می‌شود.</li>
            <li><strong>بستر برگزاری:</strong> تأمین محل کلینیک، لینک آنلاین یا خط تلفن بر عهده خود درمانگر است.</li>
            <li><strong>تعهدات کلیدی:</strong> حفظ محرمانگی کامل اطلاعات مراجعین، رعایت اخلاق حرفه‌ای، و اطلاع‌رسانی عدم حضور از ۴۸ ساعت قبل.</li>
            <li><strong>عدم دور زدن پلتفرم (بسیار مهم):</strong> درمانگر حق ندارد مراجعین پناه را خارج از پلتفرم پذیرش کند یا هزینه را مستقیماً دریافت نماید (محدودیت تا ۱۲ ماه پس از آخرین جلسه).</li>
            <li><strong>فسخ:</strong> با اعلام کتبی ۳۰ روزه توسط درمانگر امکان‌پذیر است. پناه در صورت تخلف (جعل مدرک، دور زدن پلتفرم و...) حق فسخ یکطرفه دارد.</li>
          </ul>
        </div>

        {/* =========================================
           بخش معرفی طرفین قرارداد
           ========================================= */}
        <div className="page-break-inside-avoid parties-box flex flex-col md:flex-row justify-between gap-4 sm:gap-6 bg-[#FDFDFD] p-3.5 sm:p-6 rounded-xl border border-stone-200 shadow-sm mb-6 sm:mb-8 relative z-10">
          
          {/* طرف اول */}
          <div className="w-full md:w-1/2 space-y-1.5 sm:space-y-2 text-xs sm:text-sm">
            <h3 className="text-[#0d9488] font-extrabold text-sm sm:text-base pb-1 border-b border-stone-200 mb-2 sm:mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-4 bg-[#0d9488] rounded-sm"></span>
              <span>طرف اول: پلتفرم پناه</span>
            </h3>
            <p className="m-0 text-slate-600 font-medium">به نمایندگی آقای: <strong className="text-slate-900">سینا هاشمی</strong></p>
            <p className="m-0 text-slate-600 font-medium font-mono">شماره ملی: <strong className="text-slate-900 font-sans">0110597397</strong></p>
            <p className="m-0 text-slate-600 font-medium font-mono">شماره تماس: <strong className="text-slate-900 font-sans">09197567322</strong></p>
          </div>

          {/* طرف دوم (درمانگر با فیلدهای تعاملی) */}
          <div className="w-full md:w-1/2 space-y-1.5 sm:space-y-2 text-xs sm:text-sm relative z-10">
            <h3 className="text-[#0d9488] font-extrabold text-sm sm:text-base pb-1 border-b border-stone-200 mb-2 sm:mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-4 bg-[#0d9488] rounded-sm"></span>
              <span>طرف دوم: درمانگر</span>
            </h3>
            
            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-stone-600 font-medium">
                {formData.gender === 'خانم' ? 'خانم' : (formData.gender === 'آقای' || formData.gender === 'آقا') ? 'آقا' : 'خانم/آقای'}:
              </span>
              <span className="inline-block font-bold text-stone-900 border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[120px] max-w-full break-words px-1 bg-stone-50/50 rounded">
                {formData.name || "............................"}
              </span>
              
              <span className="text-stone-600 font-medium mr-1">فرزند:</span>
              <span className="inline-block font-bold text-stone-900 border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[80px] max-w-full break-words px-1 bg-stone-50/50 rounded">
                {formData.fatherName || "................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-stone-600 font-medium">شماره ملی:</span>
              <span className="inline-block font-bold text-stone-900 font-mono border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-stone-50/50 rounded">
                {formData.nationalId || "........................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-stone-600 font-medium">نظام روانشناسی:</span>
              <span className="inline-block font-bold text-stone-900 border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-stone-50/50 rounded">
                {formData.systemId || "........................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-stone-600 font-medium">شماره همراه:</span>
              <span className="inline-block font-bold text-stone-900 font-mono border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-stone-50/50 rounded">
                {formData.phone || "........................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-stone-600 font-medium">شماره شبا:</span>
              <span className="font-bold text-stone-900 font-mono mr-0.5">IR</span>
              <span className="inline-block font-bold text-stone-900 font-mono border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[130px] max-w-full break-all px-1 bg-stone-50/50 rounded text-xs sm:text-sm">
                {formData.sheba || "........................................"}
              </span>
            </div>
          </div>
        </div>

        {/* فیلد آدرس با نمایش خودکار */}
        <div className="page-break-inside-avoid bg-[#FDFDFD] p-3.5 sm:p-4 rounded-xl border border-stone-200 mb-6 sm:mb-8 text-xs sm:text-sm relative z-10">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-1.5 sm:gap-2 leading-7 sm:leading-8">
            <span className="text-stone-600 font-bold shrink-0">آدرس دقیق درمانگر:</span>
            <span className="inline-block font-semibold text-stone-900 border-b border-dashed border-stone-300 pb-1 text-right w-full min-h-[24px] px-1 bg-stone-50/50 rounded break-all text-xs sm:text-sm">
              {formData.address || "................................................................................................................................................................................"}
            </span>
          </div>
        </div>

        {/* =========================================
           متن اصلی قرارداد (ماده‌ها)
           ========================================= */}
        <div className="space-y-4 sm:space-y-6 text-xs sm:text-sm md:text-base text-slate-800 leading-relaxed">
          
          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱ - موضوع قرارداد</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              موضوع این قرارداد عبارت است از همکاری درمانگر با پلتفرم پناه به منظور ارائه خدمات مشاوره و روان‌درمانی به مراجعانی که از طریق پلتفرم پناه معرفی می‌شوند.
              پناه صرفاً نقش واسطه معرفی و مدیریت فرآیند دریافت و پرداخت هزینه خدمات را بر عهده دارد و مسئول ارائه خدمات درمانی نمی‌باشد.
              تمام مسئولیت علمی، درمانی، اخلاقی و حرفه‌ای جلسات بر عهده درمانگر است.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۲ - مدت قرارداد</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              مدت این قرارداد یک سال شمسی از تاریخ امضا می‌باشد.
              در صورتی که هیچ‌یک از طرفین تا ۳۰ روز پیش از پایان قرارداد، عدم تمایل خود به ادامه همکاری را اعلام نکند، قرارداد به صورت خودکار برای یک سال دیگر تمدید خواهد شد.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۳ - نحوه همکاری</h2>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 sm:space-y-1.5 text-right sm:text-justify">
              <li>درمانگر متعهد می‌شود خدمات مشاوره حضوری، آنلاین یا تلفنی را مطابق اطلاعات اعلام‌شده به پناه ارائه نماید.</li>
              <li>پناه متعهد می‌شود مراجعان را حداکثر بر اساس ظرفیت اعلامی درمانگر معرفی نماید.</li>
              <li>درمانگر مختار است زمان‌های قابل رزرو خود را اعلام نماید.</li>
              <li>درمانگر موظف است در صورت تغییر ساعات کاری یا عدم امکان پذیرش مراجع، مراتب را حداقل ۴۸ ساعت قبل به پناه اطلاع دهد.</li>
            </ul>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۴ - نحوه دریافت هزینه خدمات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              کلیه پرداخت‌های مراجعان صرفاً به حساب معرفی‌شده از سوی پناه انجام می‌شود.
              درمانگر مجاز به دریافت مستقیم وجه از مراجع معرفی‌شده توسط پناه نمی‌باشد مگر با موافقت کتبی پناه.
              پناه متعهد است پس از کسر کسورات قانونی و کمیسیون توافق‌شده، سهم درمانگر را مطابق این قرارداد پرداخت نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۵ - کمیسیون همکاری</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              حق‌الزحمه پناه بابت هر جلسه مشاوره معادل <strong>۲۰ درصد</strong> مبلغ اعلامی به مراجع می‌باشد.
              این مبلغ پیش از تسویه با درمانگر کسر خواهد شد.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۶ - مالیات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              مطابق قوانین مالیاتی، مبلغی معادل <strong>۲ درصد</strong> مبلغ هر جلسه به عنوان مالیات از سهم درمانگر کسر خواهد شد.
              در صورت تغییر قوانین مالیاتی کشور، میزان کسورات مطابق قوانین جدید اصلاح خواهد شد.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۷ - نحوه تسویه حساب</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              پناه موظف است حداکثر تا روز پنجم هر ماه، گزارش مالی ماه قبل را برای درمانگر ارسال نماید.
              تسویه حساب حداکثر تا روز دهم هر ماه انجام خواهد شد.
              پرداخت صرفاً به شماره شبای اعلام‌شده توسط درمانگر انجام می‌شود.
              در صورت اشتباه بودن اطلاعات بانکی، مسئولیتی متوجه پناه نخواهد بود.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۸ - محل و بستر ارائه خدمات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              پناه هیچ‌گونه تعهدی نسبت به تأمین موارد زیر ندارد و این موارد بر عهده درمانگر خواهد بود:
            </p>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 text-right sm:text-justify mt-1.5">
              <li>محل برگزاری جلسات حضوری</li>
              <li>سامانه برگزاری جلسات آنلاین</li>
              <li>خط تلفن جلسات تلفنی</li>
            </ul>
            <p className="text-right sm:text-justify m-0 mt-2 leading-relaxed">
              درمانگر موظف است امکانات لازم برای ارائه خدمات با کیفیت مناسب را فراهم نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۹ - مدارک درمانگر</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              درمانگر اظهار می‌نماید که کلیه مدارک ارائه‌شده به پناه صحیح، معتبر و قانونی است.
              مسئولیت هرگونه جعل، ارائه اطلاعات خلاف واقع یا استفاده از مدارک فاقد اعتبار بر عهده درمانگر خواهد بود.
              در صورت احراز هرگونه مغایرت، پناه حق فسخ فوری قرارداد را خواهد داشت.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۰ - تعهدات درمانگر</h2>
            <ul className="list-decimal pr-4 sm:pr-5 space-y-1.5 text-right sm:text-justify font-medium">
              <li>۱۰-۱. خدمات مشاوره و روان‌درمانی را مطابق اصول علمی، اخلاق حرفه‌ای و قوانین جاری کشور ارائه نماید.</li>
              <li>۱۰-۲. در برخورد با مراجعان، احترام، بی‌طرفی، رازداری و شأن حرفه‌ای را رعایت کند.</li>
              <li>۱۰-۳. از هرگونه رفتار توهین‌آمیز، تبعیض‌آمیز، تحقیرکننده یا خارج از چارچوب حرفه‌ای خودداری نماید.</li>
              <li>۱۰-۴. اطلاعات مربوط به زمان‌بندی جلسات، هزینه‌ها و شرایط همکاری را بدون هماهنگی با پناه به مراجع تغییر ندهد.</li>
              <li>۱۰-۵. در صورت عدم امکان برگزاری جلسه، در اولین فرصت ممکن موضوع را به پناه و مراجع اطلاع دهد.</li>
              <li>۱۰-۶. اطلاعات تماس و مدارک حرفه‌ای خود را همواره به‌روز نگه دارد.</li>
              <li>۱۰-۷. در صورت تعلیق یا لغو پروانه فعالیت، مراتب را حداکثر ظرف ۷۲ ساعت به پناه اطلاع دهد.</li>
            </ul>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۱ - محرمانگی اطلاعات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              درمانگر متعهد است تمامی اطلاعات مربوط به مراجعان را محرمانه تلقی نماید.
              این اطلاعات شامل موارد زیر است اما محدود به آن نیست:
              اطلاعات هویتی، شماره تماس، آدرس، سوابق درمان، فایل‌های صوتی، تصاویر، پیام‌ها، اسناد پزشکی و هرگونه اطلاعات شخصی.
              درمانگر حق ندارد بدون مجوز قانونی یا رضایت مراجع، هیچ‌یک از اطلاعات فوق را منتشر، منتقل یا در اختیار شخص ثالث قرار دهد.
              این تعهد حتی پس از پایان همکاری نیز پابرجا خواهد بود.
            </p>
          </section>

          <section className="article page-break-inside-avoid">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۲ - عدم دور زدن پلتفرم (مهم)</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              درمانگر متعهد می‌شود مراجعانی را که از طریق پناه معرفی شده‌اند، خارج از بستر همکاری با پناه پذیرش ننماید.
              درمانگر حق ندارد:
            </p>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 mt-1.5 text-right sm:text-justify">
              <li>شماره شخصی خود را برای هماهنگی جلسات خارج از فرآیند تعیین‌شده توسط پناه در اختیار مراجع قرار دهد، مگر در چارچوبی که پناه برای برگزاری جلسات تعیین کرده باشد.</li>
              <li>پرداخت هزینه جلسات را مستقیماً از مراجع دریافت نماید.</li>
              <li>مراجع را به ادامه جلسات خارج از همکاری با پناه دعوت کند.</li>
            </ul>
            <p className="text-right sm:text-justify m-0 mt-2 leading-relaxed">
              این محدودیت تا <strong>۱۲ ماه پس از آخرین جلسه</strong> مراجع با درمانگر برقرار خواهد بود.
              در صورت اثبات تخلف، پناه حق فسخ قرارداد و مطالبه خسارت وارده را خواهد داشت.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۳ - کیفیت خدمات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              پناه با هدف حفظ کیفیت خدمات، عملکرد درمانگران را به صورت مستمر ارزیابی می‌نماید.
              این ارزیابی می‌تواند بر اساس مواردی چون: میزان رضایت مراجعان، تعداد شکایات ثبت‌شده، رعایت اصول اخلاق حرفه‌ای، پایبندی به زمان جلسات، کیفیت پاسخگویی و همکاری با تیم پشتیبانی انجام شود.
              در صورت مشاهده افت محسوس کیفیت یا تخلفات حرفه‌ای، پناه می‌تواند اقدامات لازم از جمله تذکر، تعلیق یا قطع همکاری را مطابق ماده ۱۵ اعمال نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۴ - رسیدگی به شکایات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              در صورت ثبت شکایت از سوی مراجع، پناه موضوع را بررسی خواهد کرد.
              درمانگر موظف است ظرف حداکثر ۵ روز کاری توضیحات خود را ارائه نماید.
              پناه پس از بررسی مستندات و در صورت لزوم اخذ توضیحات از طرفین، تصمیم مقتضی را اتخاذ خواهد نمود.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۵ و ۱۶ - تخلفات و ضمانت اجرا</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              تخلفاتی نظیر دریافت وجه خارج از پلتفرم، تلاش برای انتقال مراجع از پلتفرم، ارائه اطلاعات نادرست درباره مدارک یا سوابق، غیبت بدون اطلاع قبلی در جلسات، تأخیر مکرر، رفتار غیرحرفه‌ای با مراجع، نقض محرمانگی اطلاعات، تبلیغات شخصی برای جذب مراجعان پناه خارج از چارچوب همکاری، استفاده از الفاظ توهین‌آمیز، هرگونه تبعیض بر اساس جنسیت، قومیت، مذهب، معلولیت، درخواست هرگونه وجه اضافی از مراجع بدون اطلاع و تأیید پناه، انتشار اطلاعات یا محتوای مربوط به جلسات بدون مجوز قانونی یا رضایت معتبر تخلف محسوب می‌شوند.
            </p>
            <p className="text-right sm:text-justify m-0 mt-2 leading-relaxed">
              در صورت وقوع تخلف، پناه می‌تواند اقدامات زیر را اعمال نماید:
              تذکر شفاهی، اخطار کتبی، تعلیق موقت همکاری، کسر مطالبات در حدودی که مطابق قانون و قرارداد قابل اعمال باشد و در صورت وجود خسارت مستند، فسخ قرارداد و مطالبه خسارات واردشده در صورت وجود مستندات و مطابق قوانین حاکم.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۷ - فسخ قرارداد</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              پناه می‌تواند در مواردی چون: اثبات جعل مدارک، نقض محرمانگی اطلاعات، دریافت وجه خارج از پلتفرم، رفتار غیراخلاقی یا غیرحرفه‌ای، ارائه خدمات با کیفیت نامناسب پس از تذکر و فرصت اصلاح، صدور رأی قطعی مراجع ذیصلاح مبنی بر محرومیت از فعالیت حرفه‌ای، یا هرگونه اقدامی که به اعتبار پلتفرم آسیب جدی وارد نماید قرارداد را یکطرفه فسخ نماید.
              درمانگر نیز می‌تواند با اعلام کتبی حداقل ۳۰ روز قبل، قرارداد را فسخ نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۸ - مسئولیت‌های پناه</h2>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 text-right sm:text-justify">
              <li>پناه متعهد می‌شود مراجعان را بر اساس ظرفیت و تخصص اعلام‌شده توسط درمانگر معرفی نماید.</li>
              <li>پناه مسئولیتی در قبال نتایج درمانی، تشخیص‌های بالینی یا تصمیمات حرفه‌ای درمانگر نخواهد داشت.</li>
              <li>پناه تضمین نمی‌کند که تعداد مشخصی مراجع در هر بازه زمانی به درمانگر معرفی شود. میزان مراجع به عواملی از جمله تقاضای بازار، تخصص، تعرفه و امتیاز درمانگر بستگی دارد.</li>
              <li>پناه موظف است اطلاعات مالی و گزارش‌های مربوط به تسویه حساب را به صورت شفاف و به موقع در اختیار درمانگر قرار دهد.</li>
              <li>پناه متعهد است اطلاعات درمانگر را محرمانه نگه دارد و صرفاً برای اهداف مرتبط با همکاری از آن استفاده نماید.</li>
            </ul>
          </section>

          <section className="article">
            <h2 className="text-teal-700 font-extrabold text-sm sm:text-base md:text-lg border-b border-slate-200 pb-1 mb-1.5 sm:mb-2">ماده ۱۹ تا ۲۶ - سایر مقررات و ضمائم</h2>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1.5 text-right sm:text-justify">
              <li><strong>مالکیت داده‌ها:</strong> کلیه اطلاعات مراجعانی که از طریق پلتفرم معرفی می‌شوند متعلق به پناه است. درمانگر حق ذخیره شماره مراجعین یا استفاده از این اطلاعات برای مقاصد شخصی/تبلیغاتی را ندارد.</li>
              <li><strong>فورس ماژور (قوه قاهره):</strong> در صورت بروز شرایط فوق‌العاده خارج از کنترل طرفین (مثل بلایای طبیعی یا قطع سراسری اینترنت)، تعهدات معلق می‌شود.</li>
              <li><strong>حل اختلاف:</strong> در صورت بروز هرگونه اختلاف، طرفین ابتدا تلاش خواهند کرد ظرف مدت ۳۰ روز از طریق مذاکره مستقیم به راه‌حل توافقی دست یابند. در غیر این صورت اختلاف به داور مرضی‌الطرفین (وکیل دادگستری با تجربه) ارجاع می‌شود.</li>
              <li><strong>تغییرات قرارداد:</strong> هرگونه تغییر صرفاً با موافقت کتبی طرفین و الحاقیه معتبر است. پناه می‌تواند آیین‌نامه‌ها را با اطلاع ۱۵ روزه قبلی اصلاح کند.</li>
              <li><strong>انتقال قرارداد:</strong> انتقال قرارداد به شخص ثالث توسط درمانگر ممنوع است. پناه مجاز به انتقال حقوق در صورت فروش یا واگذاری مالکیت پلتفرم می‌باشد.</li>
              <li><strong>نسخ قرارداد:</strong> این قرارداد در ۲۶ ماده و ۴ پیوست تنظیم گردیده است که هر دو نسخه حکم واحد را دارند.</li>
            </ul>
          </section>

        </div>

        {/* =========================================
           بخش تاییدیه و امضای انتهای قرارداد
           ========================================= */}
        <div className="page-break-inside-avoid confirmation bg-[#FBFBFA] border border-stone-200 p-3.5 sm:p-6 rounded-xl mt-6 sm:mt-10 relative z-10">
          <h3 className="text-[#0d9488] font-extrabold text-sm sm:text-base md:text-lg m-0 mb-2.5 sm:mb-3 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#0d9488] shrink-0" />
            <span>تأییدیه درمانگر</span>
          </h3>
          <p className="text-right sm:text-justify text-stone-800 m-0 leading-relaxed font-semibold text-xs sm:text-sm">
            اینجانب{" "}
            <span className="inline-block font-bold text-stone-900 border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[100px] max-w-full break-words px-1 bg-stone-50/50 rounded">
              {formData.name || "........................"}
            </span>{" "}
            با کد ملی{" "}
            <span className="inline-block font-bold text-stone-900 font-mono border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-stone-50/50 rounded">
              {formData.nationalId || "........................"}
            </span>{" "}
            در تاریخ{" "}
            <span className="inline-block font-bold text-stone-900 font-mono border-b border-dashed border-stone-300 pb-0.5 text-center min-w-[90px] max-w-full break-all px-1 bg-stone-50/50 rounded">
              {formData.signDate || "........................"}
            </span>{" "}
            تأیید می‌نمایم که:
          </p>
          <ol className="list-decimal pr-4 sm:pr-5 mt-2.5 sm:mt-3 space-y-1 sm:space-y-1.5 text-xs sm:text-sm text-stone-700 leading-relaxed font-medium">
            <li>تمامی مفاد این قرارداد را مطالعه و درک کرده‌ام.</li>
            <li>فرصت کافی برای مطالعه و مشورت داشته‌ام.</li>
            <li>هیچ اجبار یا فشاری برای امضای این قرارداد اعمال نشده است.</li>
            <li>اطلاعات ارائه شده توسط من صحیح و واقعی است.</li>
            <li>مدارک پیوست (کارت ملی، پروانه، رزومه) متعلق به اینجانب و معتبر است.</li>
          </ol>
        </div>

        {/* پذیرش آیین‌نامه انضباطی */}
        <div className="page-break-inside-avoid my-6 sm:my-8 flex justify-center items-center gap-3 no-print px-1">
          <label className="flex items-center gap-2.5 sm:gap-3 cursor-pointer select-none bg-stone-50 border border-stone-200 hover:border-[#0d9488] hover:bg-[#0d9488]/5 py-2.5 px-3.5 sm:py-3 sm:px-6 rounded-xl transition-all shadow-sm max-w-full">
            <input
              type="checkbox"
              checked={acceptedDiscipline}
              onChange={(e) => setAcceptedDiscipline(e.target.checked)}
              className="w-4 h-4 sm:w-5 sm:h-5 text-[#0d9488] border-stone-300 rounded focus:ring-[#0d9488]/30 cursor-pointer accent-[#0d9488] shrink-0"
            />
            <span className="text-xs sm:text-sm font-semibold text-stone-700 leading-snug sm:leading-normal">
              <a 
                href="/discipline.html" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-[#0d9488] hover:text-[#0b7a70] underline font-bold hover:no-underline"
                onClick={(e) => e.stopPropagation()}
              >
                آیین‌نامه انضباطی درمانگران پناه
              </a>{" "}
              را مطالعه کرده و می‌پذیرم.
            </span>
          </label>
        </div>

        {/* نمایش وضعیت پذیرش آیین‌نامه در نسخه چاپی */}
        <div className="hidden print:block my-6 text-center text-xs font-bold text-stone-800">
          <div className="inline-flex items-center justify-center gap-2 border border-stone-200 bg-stone-50 px-4 py-2 rounded-lg">
            <span className="inline-flex items-center justify-center w-4 h-4 rounded border border-stone-800 text-[10px] font-black bg-white">
              {acceptedDiscipline ? "✓" : " "}
            </span>
            <span>آیین‌نامه انضباطی درمانگران پناه مطالعه شده و مورد پذیرش است.</span>
          </div>
        </div>

        {/* بخش کادرهای امضا و اثر انگشت درمانگر */}
        <div className="page-break-inside-avoid signatures mt-12 pt-8 border-t-2 border-stone-200 relative z-10">
          <div className="max-w-md mx-auto text-center">
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative rounded-2xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center p-6 min-h-[180px] cursor-pointer group
                ${signatureImage 
                  ? 'border-stone-200 bg-[#FDFDFD]' 
                  : isDragging 
                    ? 'border-[#0d9488] bg-[#0d9488]/5 scale-[1.01]' 
                    : 'border-stone-300 hover:border-[#0d9488] hover:bg-[#0d9488]/5'
                }`}
            >
              {signatureImage ? (
                <div className="relative w-full flex flex-col items-center justify-center">
                  <img 
                    src={signatureImage} 
                    alt="امضا و اثر انگشت درمانگر به همراه تاریخ" 
                    className="max-h-40 object-contain rounded-lg"
                  />
                  {/* نشانگر انیمیشنی تایید آپلود */}
                  <motion.div 
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    className="no-print absolute -top-3 -right-3 bg-emerald-600 text-white rounded-full p-1.5 shadow-md flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold pointer-events-none"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span className="text-[11px]">تصویر تایید شد</span>
                  </motion.div>

                  {/* دکمه حذف تصویر */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSignatureImage(null);
                    }}
                    className="no-print absolute -top-3 -left-3 bg-rose-500 hover:bg-rose-600 text-white rounded-full p-1.5 shadow-md transition-all hover:scale-110 cursor-pointer flex items-center justify-center"
                    title="حذف تصویر"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                  <input 
                    id="signature_file"
                    type="file" 
                    required
                    accept="image/*" 
                    onChange={handleFileChange} 
                    className="hidden" 
                  />
                  <div className="no-print flex flex-col items-center">
                    <Upload className="w-8 h-8 text-stone-400 mb-3 transition-colors group-hover:text-[#0d9488]" />
                    <span className="text-sm font-bold text-stone-700 text-center leading-relaxed">
                      محل ارسال امضا و اثر انگشت درمانگر به همراه تاریخ
                    </span>
                    <span className="text-xs text-stone-400 mt-2 font-medium">
                      برای ارسال عکس، کلیک کنید یا فایل را به اینجا بکشید
                    </span>
                  </div>
                  {/* در حالت پرینت، اگر تصویری آپلود نشده بود، این متن رسمی چاپ شود */}
                  <div className="hidden print:flex flex-col items-center justify-center h-32">
                    <span className="text-xs font-bold text-stone-400 text-center leading-relaxed">
                      محل ارسال امضا و اثر انگشت درمانگر به همراه تاریخ
                    </span>
                  </div>
                </label>
              )}
            </div>

            {/* دکمه / باکس ثبت قرارداد زیر کادر آپلود عکس */}
            <div className="no-print mt-5">
              <button
                type="submit"
                id="mainSubmitBtn"
                form="contractForm"
                disabled={!isFormValid}
                onClick={() => {
                  if (!isFormValid) return;
                  const form = document.getElementById('contractForm') as HTMLFormElement;
                  if (form) {
                    form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                  }
                }}
                className={`w-full font-bold py-4 px-6 rounded-2xl transition-all duration-200 flex flex-col items-center justify-center gap-1 text-sm border ${
                  isFormValid
                    ? 'bg-[#0d9488] hover:bg-[#0b7a70] active:scale-[0.99] text-white shadow-md hover:shadow-lg border-[#0d9488]/20 cursor-pointer group'
                    : 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed shadow-none'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck className={`w-5 h-5 transition-transform ${isFormValid ? 'group-hover:scale-110' : ''}`} />
                  <span className="tracking-wide">ثبت قرارداد</span>
                </div>
                {!isFormValid && (
                  <span className="text-[11px] font-normal text-stone-400">
                    (تکمیل تمام فیلدها و تصویر امضا الزامی است)
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

      </main>

      {/* Bottom Status Bar - در پرینت پنهان می‌شود */}
      <footer className="no-print mt-8 max-w-[900px] mx-auto px-4 flex justify-between items-center text-xs text-stone-500 pb-6">
        <div className="flex gap-6">
          <span>استاندارد سند: A4 Standard</span>
          <span>حاشیه امن چاپی: 2.0cm</span>
          <span>فونت رسمی: Vazirmatn / Inter</span>
        </div>
        <div className="flex items-center gap-2 font-medium">
          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
          <span className="text-emerald-700">آماده خروجی PDF</span>
        </div>
      </footer>

      {/* دکمه شناور پرینت برای دسترسی آسان در دسکتاپ - در پرینت مخفی می‌شود */}
      <div className="no-print fixed bottom-6 left-6 z-50">
        <button
          onClick={handlePrint}
          className="flex items-center justify-center gap-2 bg-[#0d9488] hover:bg-[#0b7a70] text-white font-extrabold w-14 h-14 md:w-auto md:h-auto md:py-3.5 md:px-6 rounded-full cursor-pointer shadow-lg shadow-teal-700/20 hover:scale-105 active:scale-95 transition-all text-sm"
          title="چاپ قرارداد و خروجی PDF"
          id="print-btn-floating"
        >
          <Printer className="w-5 h-5 shrink-0" />
          <span className="hidden md:inline-block font-bold">چاپ و خروجی PDF</span>
        </button>
      </div>
      
    </div>
  );
}
