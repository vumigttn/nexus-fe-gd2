import { QueryProvider } from "@/components/query-provider";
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
          <QueryProvider>
            {children}
            <ChatBox />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
