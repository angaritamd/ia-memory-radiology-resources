import React, { useEffect } from "react";
import useAuth from "@/utils/useAuth";
import { Brain } from "lucide-react";

export default function LogoutPage() {
  const { signOut } = useAuth();

  useEffect(() => {
    const performLogout = async () => {
      await signOut({
        callbackUrl: "/account/signin",
        redirect: true,
      });
    };
    performLogout();
  }, [signOut]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center space-y-6">
        <div className="flex justify-center">
          <div className="p-4 bg-indigo-500/20 rounded-2xl">
            <Brain className="w-16 h-16 text-indigo-400" />
          </div>
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-white">Signing out...</h2>
          <p className="text-gray-400">Please wait</p>
        </div>
        <div className="flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
        </div>
      </div>
    </div>
  );
}
