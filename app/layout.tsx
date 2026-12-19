import { ThemeProvider } from "@/components/theme-provider";
import { ChatBox } from "@/components/chatbox";
import { Inter } from "next/font/google";
import "./globals.css";

// Khởi tạo font Inter
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className={inter.className} suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <ChatBox />
        </ThemeProvider>
      </body>
    </html>
  );
}
