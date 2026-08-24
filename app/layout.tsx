import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://v-level-weekly-quest.psdrbhy.chatgpt.site"),
  title: "V / LEVEL - 体型养成游戏",
  description: "把每周训练、蛋白质目标和计划内奖励变成一场能长期坚持的体型养成游戏。",
  icons: { icon: "/favicon.png", shortcut: "/favicon.png" },
  openGraph: {
    title: "V / LEVEL - 只赢下这一周",
    description: "训练打卡、蛋白质连击、计划内奖励和长期关卡。",
    url: "/",
    siteName: "V / LEVEL",
    locale: "zh_CN",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "V / LEVEL 体型养成游戏" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "V / LEVEL - 只赢下这一周",
    description: "训练打卡、蛋白质连击、计划内奖励和长期关卡。",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
