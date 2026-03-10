"use client";

import {
    MessageCircle,
    Mail,
    Bot,
    HelpCircle,
    FileText,
    AlertCircle,
    CheckCircle2,
    ChevronRight,
    Smartphone,
} from "lucide-react";
import { useAppVersion } from "../../hooks/useAppVersion";

export default function InfoBantuanContent() {
    const { displayVersion, month, year } = useAppVersion();
    const waNumber = "6281519308420";
    const waMessage =
        "Hallo+saya+hubungi+Tim+Support+karena+ada+kendala+di+aplikasi+Le+Kasira+Dawa...";
    const waLink = `https://api.whatsapp.com/send/?phone=${waNumber}&text=${waMessage}`;

    return (
        <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                            Tentang & Bantuan
                        </h1>
                        <p className="mt-2 text-slate-600">
                            Pusat informasi dan kendala teknis untuk aplikasi{" "}
                            <strong>Le Kasira - Dawa</strong>.
                        </p>
                    </div>

                    <div className="bg-white rounded-xl border border-blue-100 shadow-sm overflow-hidden">
                        <div className="bg-blue-50/50 px-6 py-4 border-b border-blue-100 flex items-center gap-3">
                            <Smartphone className="text-blue-600" size={20} />
                            <h2 className="font-bold text-slate-800">Informasi Aplikasi</h2>
                        </div>
                        <div className="p-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 rounded-lg p-4 border border-slate-100">
                                <div>
                                    <div className="text-xs text-slate-500 uppercase tracking-wide font-semibold mb-1">
                                        Nama Aplikasi
                                    </div>
                                    <div className="font-bold text-lg text-slate-800">
                                        Le Kasira - Dawa
                                    </div>
                                </div>
                                <div className="sm:text-right">
                                    <div className="text-xs text-slate-500 uppercase tracking-wide font-semibold mb-1">
                                        Versi Rilis
                                    </div>
                                    <div className="font-mono font-bold text-blue-600">{displayVersion}</div>
                                </div>
                                <div className="sm:text-right">
                                    <div className="text-xs text-slate-500 uppercase tracking-wide font-semibold mb-1">
                                        Update Terakhir
                                    </div>
                                    <div className="font-medium text-slate-700">{month} {year}</div>
                                </div>
                            </div>
                            <div className="mt-4 text-sm text-slate-600">
                                Aplikasi ini merupakan bagian dari ekosistem{" "}
                                <strong>Le easy Gen AI</strong> yang dirancang khusus untuk
                                operasional kasir dan manajemen data yang lebih efisien.
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center gap-3">
                            <FileText className="text-slate-500" size={20} />
                            <h2 className="font-bold text-slate-700">Tentang Platform Induk</h2>
                        </div>
                        <div className="p-6">
                            <p className="text-slate-600 leading-relaxed text-justify mb-4">
                                <strong className="text-slate-900">Le easy</strong> adalah pionir
                                platform digital berbasis{" "}
                                <span className="inline-block bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-sm font-semibold mx-1">
                                    AI Chatbot - ERP
                                </span>
                                yang telah berevolusi menjadi sebuah ekosistem solusi teknologi
                                terintegrasi.
                            </p>
                            <p className="text-slate-600 leading-relaxed text-justify">
                                Kami menghadirkan berbagai solusi presisi untuk industri, bisnis,
                                properti premium, pendidikan, dan kehidupan cerdas berbasis data
                                dengan bantuan teknologi <em>AI Automation</em>.
                            </p>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center gap-3">
                            <CheckCircle2 className="text-green-600" size={20} />
                            <h2 className="font-bold text-slate-700">Visi & Komitmen Kami</h2>
                        </div>
                        <div className="p-6">
                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-green-50 rounded-lg shrink-0">
                                    <Bot className="text-green-600 w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-slate-900 mb-2">
                                        1 Juta IKM Adaptif AI
                                    </h3>
                                    <p className="text-slate-600 leading-relaxed">
                                        Kami berkomitmen mewujudkan 1 Juta Industri Kecil & Menengah
                                        yang adaptif terhadap Artificial Intelligence. Transformasi
                                        digital bukan lagi pilihan, melainkan keharusan untuk masa
                                        depan industri Indonesia.
                                    </p>
                                    <div className="mt-4 p-3 bg-slate-50 border border-slate-100 rounded text-sm text-slate-600 italic">
                                        "Le easy Gen AI membantu IKM memulai perjalanan industri 4.0
                                        dengan cara yang praktis dan terjangkau."
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white rounded-xl border border-blue-200 shadow-sm overflow-hidden ring-4 ring-blue-50">
                        <div className="bg-blue-600 px-6 py-4 flex items-center gap-3">
                            <HelpCircle className="text-white" size={20} />
                            <h2 className="font-bold text-white">Butuh Bantuan?</h2>
                        </div>

                        <div className="p-6 space-y-6">
                            <div className="text-center">
                                <p className="text-slate-600 text-sm mb-4">
                                    Jika aplikasi <strong>Le Kasira</strong> mengalami kendala atau
                                    error, silakan hubungi tim support kami.
                                </p>
                            </div>

                            <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block w-full"
                            >
                                <button className="w-full group bg-green-50 hover:bg-green-100 border border-green-200 text-green-700 p-4 rounded-xl transition-all duration-200 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-green-500 text-white p-2 rounded-lg shadow-sm group-hover:scale-110 transition-transform">
                                            <MessageCircle size={20} />
                                        </div>
                                        <div className="text-left">
                                            <div className="font-bold text-slate-800">Chat WhatsApp</div>
                                            <div className="text-xs text-green-700">Respon Cepat</div>
                                        </div>
                                    </div>
                                    <ChevronRight
                                        size={18}
                                        className="opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition"
                                    />
                                </button>
                            </a>

                            <a href="mailto:info@leeasy.id" className="block w-full">
                                <button className="w-full group bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 p-4 rounded-xl transition-all duration-200 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-slate-200 text-slate-600 p-2 rounded-lg shadow-sm group-hover:bg-blue-100 group-hover:text-blue-600 transition-colors">
                                            <Mail size={20} />
                                        </div>
                                        <div className="text-left">
                                            <div className="font-bold text-slate-800">Kirim Email</div>
                                            <div className="text-xs text-slate-500">info@leeasy.id</div>
                                        </div>
                                    </div>
                                    <ChevronRight
                                        size={18}
                                        className="opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition"
                                    />
                                </button>
                            </a>
                        </div>

                        <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 text-center">
                            <p className="text-xs text-slate-400">
                                Tim support tersedia Senin - Jumat (09:00 - 17:00 WIB)
                            </p>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                        <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2 text-sm">
                            <AlertCircle size={16} className="text-amber-500" />
                            Catatan Penting
                        </h3>
                        <ul className="space-y-3 text-sm text-slate-600">
                            <li className="flex gap-2">
                                <span className="block w-1.5 h-1.5 mt-1.5 bg-slate-300 rounded-full shrink-0"></span>
                                Pastikan Anda menggunakan versi <strong>{displayVersion}</strong> untuk fitur
                                terbaru.
                            </li>
                            <li className="flex gap-2">
                                <span className="block w-1.5 h-1.5 mt-1.5 bg-slate-300 rounded-full shrink-0"></span>
                                Screenshot kendala Anda sebelum menghubungi CS agar penanganan
                                lebih cepat.
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
