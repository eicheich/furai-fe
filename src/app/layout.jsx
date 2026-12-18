import '../index.css';

export const metadata = {
  title: 'Furai — posture reveal',
  description: 'A study buddy with a spine.',
};

export default function RootLayout({ children }) {
  return <html lang="en"><head>
    <meta name="theme-color" content="#303ca3" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Dela+Gothic+One&family=M+PLUS+Rounded+1c:wght@500;700;800&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&display=swap" rel="stylesheet" />
  </head><body>{children}</body></html>;
}
