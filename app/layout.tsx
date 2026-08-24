import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://v-level-weekly-quest.psdrbhy.chatgpt.site"),
  title: "LIFE / SIDE - 工作之外的生活系统",
  description: "规划健身、游泳、篮球、唱歌与更多生活项目，用记录、积分和奖励认真经营工作之外的生活。",
  icons: { icon: "/favicon.png", shortcut: "/favicon.png" },
  openGraph: {
    title: "LIFE / SIDE - 工作之外，也要认真生活",
    description: "记录生活、规划日历、积分奖励，认真经营工作之外的每一天。",
    url: "/",
    siteName: "LIFE / SIDE",
    locale: "zh_CN",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "LIFE / SIDE 工作之外的生活系统" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "LIFE / SIDE - 工作之外，也要认真生活",
    description: "记录生活、规划日历、积分奖励，认真经营工作之外的每一天。",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
