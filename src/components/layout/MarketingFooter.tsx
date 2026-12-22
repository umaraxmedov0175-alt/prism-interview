import Link from 'next/link';

const GROUPS = [
  {
    title: 'Practice',
    links: [
      ['/#tracks', 'Tracks'],
      ['/questions', 'Questions'],
      ['/learn', 'Guides'],
      ['/app/practice/new', 'Start mock'],
    ],
  },
  {
    title: 'Prism',
    links: [
      ['/about', 'About'],
      ['/pricing', 'Pricing'],
      ['/contact', 'Contact'],
    ],
  },
  {
    title: 'Legal',
    links: [
      ['/privacy', 'Privacy'],
      ['/terms', 'Terms'],
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="on-colour overflow-hidden bg-[#111113] text-[#f3f3f0]">
      <div className="mx-auto grid max-w-[1384px] gap-12 px-4 pb-16 pt-16 sm:px-8 md:grid-cols-2">
        <p className="max-w-[20ch] text-3xl font-semibold leading-tight tracking-tight">
          Honest interview practice. Before the interview, never during it.
        </p>
        <div className="grid grid-cols-3 gap-6">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <p className="text-[15px] text-[#a5a5ab]">{group.title}</p>
              <ul className="mt-2">
                {group.links.map(([href, label]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="inline-block py-1.5 font-medium underline-offset-4 hover:underline"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden="true">
        <p className="ghost-word -mb-[0.05em] text-center text-[29.5vw]">Prism</p>
        {['red', 'amber', 'green', 'blue', 'violet'].map((ray) => (
          <div key={ray} className="h-[1.6vw]" style={{ backgroundColor: `var(--ray-${ray})` }} />
        ))}
      </div>
    </footer>
  );
}
