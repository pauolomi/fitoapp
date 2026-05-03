'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

const NAV = [
  { href: '/mapa', label: 'Mapa', icon: '🗺️' },
  { href: '/tractaments', label: 'Tractaments', icon: '🌿' },
  { href: '/stock', label: 'Stock', icon: '📦' },
  { href: '/productes', label: 'Productes', icon: '🧪' },
  { href: '/quadern', label: 'Quadern', icon: '📋' },
];

export default function Navigation() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <nav className="bg-white border-t border-gray-200 safe-area-bottom">
      <div className="flex items-stretch">
        {NAV.map(item => {
          const active = pathname === item.href || (item.href !== '/mapa' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center justify-center py-2 px-1 text-xs transition-colors ${
                active ? 'text-green-700 font-semibold' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <span className="text-xl leading-none mb-0.5">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
        <button
          onClick={handleLogout}
          className="flex-1 flex flex-col items-center justify-center py-2 px-1 text-xs text-gray-400 hover:text-red-500 transition-colors"
        >
          <span className="text-xl leading-none mb-0.5">🚪</span>
          <span>Sortir</span>
        </button>
      </div>
    </nav>
  );
}
