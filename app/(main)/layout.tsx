// @/app/(main)/layout.tsx

"use client";

import { UserPreferencesProvider } from "@/components/providers/user-preferences-provider";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { ViewPreferencesProvider } from "./_components/main-layout/providers/view-preferences-provider";
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { MainSidebar } from './_components/main-layout/sidebar/main-sidebar';
import { MainHeader } from './_components/main-layout/header/main-header';

interface MainLayoutProps {
  children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  return (
    <UserPreferencesProvider>
      <WorkspaceProvider>
        <ViewPreferencesProvider>
          <div className="h-screen overflow-hidden">
          <SidebarProvider className="size-full">
            {/* Main Sidebar */}
            <MainSidebar />

            {/* Main Content Area - Follow ShadCN's official pattern */}
            <SidebarInset className="flex flex-col">
              {/* Header Component - Sticky within SidebarInset */}
              <MainHeader />

              {/* Page Content - Flexible content area between header and footer */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden">
                <div className="flex flex-col gap-4 p-4 h-full">
                  {children}
                </div>
              </div>
            </SidebarInset>
          </SidebarProvider>
          </div>
        </ViewPreferencesProvider>
      </WorkspaceProvider>
    </UserPreferencesProvider>
  );
};

export default MainLayout;
