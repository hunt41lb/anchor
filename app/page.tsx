// @/app/page.tsx

import Image from 'next/image';
import { LogIn, BookOpen } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { LoginButton } from '@/components/auth/login-button';
import { RegisterButton } from '@/components/auth/register-button';


export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col justify-center items-center px-6 py-12 lg:px-8">
      {/* Logo */}
      <Image
        alt="Anchor"
        src="/full-logo-dark.png"
        width={150}
        height={150}
        className="w-auto mb-8"
      />

      {/* Buttons */}
      <div className="flex flex-row items-center justify-center space-x-4">
        <LoginButton>
          <Button
            variant="outline"
            size="lg"
            className="cursor-pointer"
          >
            <LogIn className="mr-2" />
            Sign In
          </Button>
        </LoginButton>
        <RegisterButton>
          <Button
            variant="outline"
            size="lg"
            className="cursor-pointer"
          >
            <BookOpen className="mr-2" />
            Register
          </Button>
        </RegisterButton>
      </div>
    </div>
  );
}
