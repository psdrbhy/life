import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://life-eight-xi.vercel.app"),
  title: "DUO / TRACK - 两个人的音乐与健身打卡",
  description: "两个人一起记录音乐和健身，在彼此的陪伴中把喜欢的生活坚持下去。",
  icons: { icon: "/favicon.png", shortcut: "/favicon.png" },
  openGraph: {
    title: "DUO / TRACK - 两个人的音乐与健身打卡",
    description: "音乐、健身、共同目标和每一次击掌，都记录在两个人的打卡板里。",
    url: "/",
    siteName: "DUO / TRACK",
    locale: "zh_CN",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "DUO / TRACK 两个人的打卡系统" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "DUO / TRACK - 两个人的音乐与健身打卡",
    description: "一起打卡音乐与健身，把喜欢的事坚持下去。",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
