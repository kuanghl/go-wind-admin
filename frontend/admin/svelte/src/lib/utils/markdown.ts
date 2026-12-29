import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

/** AI 输出不可信：markdown 解析后必须经 DOMPurify 消毒 */
export function renderMarkdown(content: string): string {
	const html = marked.parse(content || '', { async: false }) as string;
	return DOMPurify.sanitize(html);
}
