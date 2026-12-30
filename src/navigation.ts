import { getPermalink, getBlogPermalink, getAsset } from './utils/permalinks';

const moreLinks = [
  {
    text: 'Interviews',
    href: getPermalink('/interviews'),
  },
  {
    text: 'Reviews',
    href: getPermalink('/reviews'),
  },
  {
    text: 'Tablature',
    href: getPermalink('/tablature'),
  },
  {
    text: 'Fan Club',
    href: getPermalink('/fan-club'),
  },
];

export const headerData = {
  links: [
    {
      text: 'News',
      href: getBlogPermalink(),
    },
    {
      text: 'Bio',
      href: getPermalink('/bio'),
    },
    {
      text: 'Music',
      href: getPermalink('/music'),
    },
    {
      text: 'Tour',
      href: getPermalink('/tour'),
    },
    {
      text: 'Videos',
      href: getPermalink('/videos'),
    },
    {
      text: 'Images',
      href: getPermalink('/images'),
    },
    {
      text: 'More...',
      links: moreLinks,
    },
    {
      text: 'Contact',
      href: getPermalink('/contact'),
    },
  ],
};

export const footerData = {
  links: [
    {
      title: 'News',
      links: [
        { text: 'All Posts', href: getBlogPermalink() },
        { text: 'News Only', href: getPermalink('news', 'category') },
        { text: 'Videos Only', href: getPermalink('video', 'tag') },
      ],
    },
    {
      title: 'Explore',
      links: [
        { text: 'Bio', href: getPermalink('/bio') },
        { text: 'Music', href: getPermalink('/music') },
        { text: 'Tour', href: getPermalink('/tour') },
        { text: 'Videos', href: getPermalink('/videos') },
        { text: 'Images', href: getPermalink('/images') },
        { text: 'Contact', href: getPermalink('/contact') },
      ],
    },
    {
      title: 'More',
      links: moreLinks,
    },
  ],
  secondaryLinks: [
    { text: 'Terms', href: getPermalink('/terms') },
    { text: 'Privacy Policy', href: getPermalink('/privacy') },
  ],
  socialLinks: [
    { ariaLabel: 'Facebook', icon: 'tabler:brand-facebook', href: 'https://www.facebook.com/FatesWarning' },
    { ariaLabel: 'Instagram', icon: 'tabler:brand-instagram', href: 'https://www.instagram.com/fateswarningofficial/' },
    { ariaLabel: 'X (Twitter)', icon: 'tabler:brand-x', href: 'https://x.com/fateswarning' },
    { ariaLabel: 'YouTube', icon: 'tabler:brand-youtube', href: 'https://youtube.com/fateswarningvideos' },
    { ariaLabel: 'Metal Blade Records', icon: 'tabler:disc', href: 'https://www.metalblade.com/fateswarning/' },
    { ariaLabel: 'RSS', icon: 'tabler:rss', href: getAsset('/rss.xml'), target: '_self' },
  ],
  footNote: `
  © 2026 Fates Warning<br />
  Site by <a class="text-[#E6DCCB] hover:text-[#D9A441] hover:underline transition duration-150 ease-in-out" href="https://michaelkizer.com/" target="_blank" rel="noopener noreferrer">Michael Kizer</a><br />
  "Long Day Good Night" Artwork by <a class="text-[#E6DCCB] hover:text-[#D9A441] hover:underline transition duration-150 ease-in-out" href="https://www.patrickatkins.co.uk/" target="_blank" rel="noopener noreferrer">Patrick Atkins</a>
  `,
};
