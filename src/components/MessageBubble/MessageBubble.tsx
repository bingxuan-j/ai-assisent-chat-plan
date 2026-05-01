import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import type { ChatMessage } from '@/types/chat';
import { markdownClassName } from '@/utils/markdown';

type MessageBubbleProps = {
  message: ChatMessage;
};

const statusLabelMap = {
  pending: '等待中',
  streaming: '生成中',
  done: '',
  interrupted: '已中断',
  error: '出错',
} as const;

export function MessageBubble({ message }: MessageBubbleProps) {
  const { role, content, status, errorMessage } = message;
  const isUser = role === 'user';

  return (
    <article className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-[22px] px-4 py-3 text-sm leading-6 shadow-sm md:max-w-[75%] ${
          isUser
            ? 'bg-slate-900 text-white'
            : 'border border-slate-200 bg-white text-slate-800'
        }`}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap break-words">{content}</div>
        ) : (
          <div className={markdownClassName}>
            <ReactMarkdown
              rehypePlugins={[rehypeHighlight]}
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ ...props }) => (
                  <a
                    {...props}
                    className="text-sky-700 underline underline-offset-2"
                    rel="noreferrer"
                    target="_blank"
                  />
                ),
                code: ({ children, className, ...props }) => {
                  const text = String(children);
                  const isBlock = Boolean(className) || text.includes('\n');

                  if (!isBlock) {
                    return (
                      <code
                        {...props}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.9em] text-slate-800"
                      >
                        {children}
                      </code>
                    );
                  }

                  return (
                    <code {...props} className={className}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {content || (status === 'streaming' ? '...' : '')}
            </ReactMarkdown>
          </div>
        )}

        {!isUser && status !== 'done' ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{statusLabelMap[status]}</span>
            {errorMessage ? <span>{errorMessage}</span> : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
