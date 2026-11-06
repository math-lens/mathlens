import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MathLens",
  description: "수학 개념 관계 지식 연결",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="bg-[#F5F0EB] min-h-screen">
        {children}
      </body>
    </html>
  );
}