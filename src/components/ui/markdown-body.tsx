import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type { Components } from "react-markdown";
import { CodeBlock } from "@/components/ui/code-block";
import type { Element, ElementContent } from "hast";
import { ArticleGallery } from "@/components/ui/article-gallery";
import { ChallengeCard } from "@/components/ui/challenge-card";
import { CaseFile, type CaseImage } from "@/components/ui/case-file";

function collectImages(node: Element | ElementContent): CaseImage[] {
  if (node.type !== "element") return [];
  if (node.tagName === "img" && typeof node.properties.src === "string") {
    return [{ src: node.properties.src, alt: String(node.properties.alt ?? ""), view: node.properties.title ? String(node.properties.title) : undefined }];
  }
  return node.children.flatMap(collectImages);
}

function onlyImages(node: Element | ElementContent): boolean {
  if (node.type === "text") return !node.value.trim();
  if (node.type !== "element") return false;
  return node.tagName === "img" || node.tagName === "br" ||
    (node.tagName === "a" && node.children.every(onlyImages));
}

export function articleHeadings(content: string) {
  let fence: string | null = null;
  return content.split("\n").flatMap((line, index) => {
    const delimiter = line.match(/^\s*(`{3,}|~{3,})/);
    if (delimiter) {
      if (!fence) fence = delimiter[1];
      else if (delimiter[1][0] === fence[0] && delimiter[1].length >= fence.length) fence = null;
      return [];
    }
    if (fence) return [];
    const heading = line.match(/^#{1,3}\s+(.+?)\s*#*$/);
    return heading ? [{ id: "section-" + (index + 1), text: heading[1].replace(/[*_`]/g, "") }] : [];
  });
}

/** Images titled "puzzle" and "solved" become a switchable case file; anything else is a plain gallery. */
function Shots({ images }: { images: CaseImage[] }) {
  return images.some((image) => image.view === "solved") ? <CaseFile images={images} /> : <ArticleGallery images={images} />;
}

const components: Components = {
  p: ({ node, ...props }) => node && node.children.every(onlyImages) && collectImages(node).length
    ? <Shots images={collectImages(node)} /> : <p {...props} />,
  h1: ({ node, ...props }) => <h2 id={"section-" + node?.position?.start.line} {...props} />,
  h2: ({ node, ...props }) => <h2 id={"section-" + node?.position?.start.line} {...props} />,
  h3: ({ node, ...props }) => <h3 id={"section-" + node?.position?.start.line} {...props} />,
  a: ({ node: _node, href, ...props }) => {
    const external = /^https?:\/\//.test(href ?? "");
    const media = /^\/media\//.test(href ?? "");
    return <a href={href} target={external || media ? "_blank" : undefined} rel={external || media ? "noopener noreferrer" : undefined} {...props} />;
  },
  table: ({ node, ...props }) => node && collectImages(node).length
    ? <ArticleGallery images={collectImages(node)} layout="row" />
    : <div className="article-table" role="region" aria-label="Article table" tabIndex={0}><table {...props} /></div>,
  pre: ({ node, children }) => {
    const code = node?.children.find((child) => child.type === "element" && child.tagName === "code");
    const classes = code?.type === "element" ? code.properties.className : [];
    const language = Array.isArray(classes)
      ? String(classes.find((name) => String(name).startsWith("language-")) ?? "").replace(/^language-/, "")
      : "";
    if (language === "challenge" && code?.type === "element") {
      return <ChallengeCard source={code.children.map((c) => (c.type === "text" ? c.value : "")).join("")} />;
    }
    return <CodeBlock language={language}>{children}</CodeBlock>;
  },
  code: ({ node: _node, ...props }) => <code {...props} />,
  img: ({ node: _node, alt, ...props }) => <img alt={alt ?? ""} loading="lazy" {...props} />,
};

export function MarkdownBody({ children }: { children: string }) {
  return <div className="article-prose"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { ignoreMissing: true }]]} components={components}>{children}</ReactMarkdown></div>;
}
