import Link from 'next/link';

export default function Back() {
  return (
    <Link href="/" className="text-indigo-600 hover:underline">
      ← Back
    </Link>
  );
}
