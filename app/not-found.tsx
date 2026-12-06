import Link from 'next/link';
import AvMonogram from '@/src/components/AvMonogram';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] px-6 text-center text-[#18181B] dark:bg-[#09090B] dark:text-[#E4E4E7]">
      <AvMonogram className="h-9 w-9" />
      <p className="mt-6 font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
        404 · Page Not Found
      </p>
      <h1 className="mt-3 font-serif text-3xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-4xl">
        This page could not be found.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
        The requested route does not exist on Anton Valois&apos;s portfolio.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-sm bg-[#09090B] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
      >
        Return to Portfolio
      </Link>
    </main>
  );
}
