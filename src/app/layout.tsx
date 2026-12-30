import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Permit: roles and permissions, enforced on the server',
  description:
    'A live demo of grantable, explicit permissions in Next.js: sign in as an Admin, Editor or Viewer and watch the server enforce every rule.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
