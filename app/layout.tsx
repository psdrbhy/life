import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "V / LEVEL - 体型养成游戏",
  description: "把每周训练、蛋白质目标和计划内奖励变成一场能长期坚持的体型养成游戏。",
  icons: { icon: "/favicon.png", shortcut: "/favicon.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
