import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "@auth/create/react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      cacheTime: 1000 * 60 * 30, // 30 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function RootLayout({ children }) {
  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <div className="bg-[#0f0f0f] text-gray-100 min-h-screen font-inter">
          <div className="max-w-6xl mx-auto px-4 py-8">{children}</div>
        </div>
      </QueryClientProvider>
    </SessionProvider>
  );
}
