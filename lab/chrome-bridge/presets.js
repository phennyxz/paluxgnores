// Best-effort UI presets; validate on each actual conversation before authorizing.
const PRESETS={
 Q:{input:'textarea, [contenteditable="true"][role="textbox"]',send:'button[aria-label="Send"],button[aria-label="Enviar"],button[data-testid="send-button"],button#send-message-button',assistant:'[data-role="assistant"] .markdown,[data-message-author-role="assistant"] .markdown,.qwen-markdown',stop:'button[aria-label*="Stop"],button[aria-label*="Parar"],button[title*="Stop"]'},
 D:{input:'textarea#chat-input, textarea[placeholder], [contenteditable="true"][role="textbox"]',send:'button[aria-label="Send"],button[aria-label="Enviar"],[role="button"][aria-label="Send"],.ds-icon-button[aria-label="Send"]',assistant:'[data-role="assistant"] .ds-markdown,[data-message-author-role="assistant"] .ds-markdown,.ds-markdown',stop:'button[aria-label*="Stop"],[role="button"][aria-label*="Stop"],button[aria-label*="Parar"]'},
 G:{input:'rich-textarea [contenteditable="true"], .ql-editor[contenteditable="true"]',send:'button.send-button,button[aria-label="Send message"],button[aria-label="Enviar mensagem"]',assistant:'model-response .markdown,model-response message-content,model-response .model-response-text',stop:'button[aria-label*="Stop"],button[aria-label*="Parar"],button.stop-button'},
 C:{input:'#prompt-textarea',send:'button[data-testid="send-button"]',assistant:'[data-message-author-role="assistant"] .markdown',stop:'button[data-testid="stop-button"],button[aria-label*="Stop"],button[aria-label*="Parar"]'}
};
const LABELS={Q:'Qwen',D:'DeepSeek',G:'Gemini',C:'ChatGPT'};
