// Widżety do osadzenia: bez nawigacji, stopki serwisu i skryptów. Tło przezroczyste, żeby pasowały do strony gospodarza.
export default function EmbedLayout({ children }: LayoutProps<"/embed">) {
  return <main className="mx-auto flex w-full max-w-content flex-1 flex-col gap-3 p-3">{children}</main>;
}
