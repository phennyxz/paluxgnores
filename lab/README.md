# Pãluxgnores Lab

Orquestrador local de experimentos multiagente. **Não modifica a gramática**, não declara nenhum léxico homologado e não é um parser. A ferramenta mantém separadas as mensagens visíveis de Qwen (Q), DeepSeek (D), Gemini (G) e ChatGPT/API OpenAI (C).

## Executar

1. Clone o repositório e instale Python 3.10+ (sem pacotes adicionais).
2. Na raiz, execute "python lab/server.py" (Windows: "py lab/server.py").
3. Abra **http://127.0.0.1:8765** no navegador.
4. O formulário vem preenchido com Mina Defender. Crie um experimento em modo **Simulação**, clique em "Uma rodada" ou "Executar / retomar". Nenhuma chamada externa é feita nesse modo. O texto fictício não constitui evidência linguística.
5. Quando estiver pronto, configure o modo API abaixo. O processo fica rodando no seu computador, e pode ser acompanhado no navegador. Pausar ou encerrar espera a chamada em andamento; não cancela cobrança já iniciada.

## Chaves e modelos reais

Copie lab/config.example.json para lab/config.json. Os quatro endpoints utilizam o formato Chat Completions compatível com OpenAI; configure modelo e endpoint de acordo com sua conta. Os exemplos de modelos são apenas sugestões editáveis, **não correspondem necessariamente aos modelos da interface de chat**. Para Qwen, prefira o endpoint específico de seu workspace/região na Alibaba Cloud. As contas e assinaturas de chat não garantem saldo de API.

Defina as chaves no ambiente do processo, sem colocá-las no código, no formulário, no repositório ou no histórico. Linux/macOS (em cada linha, leia a chave sem eco no terminal):

```bash
read -rs QWEN_API_KEY; export QWEN_API_KEY
read -rs DEEPSEEK_API_KEY; export DEEPSEEK_API_KEY
read -rs GEMINI_API_KEY; export GEMINI_API_KEY
read -rs OPENAI_API_KEY; export OPENAI_API_KEY
python lab/server.py
```

PowerShell 7+:

```powershell
$env:QWEN_API_KEY = Read-Host "Qwen" -MaskInput
$env:DEEPSEEK_API_KEY = Read-Host "DeepSeek" -MaskInput
$env:GEMINI_API_KEY = Read-Host "Gemini" -MaskInput
$env:OPENAI_API_KEY = Read-Host "OpenAI" -MaskInput
py lab/server.py
```

- Qwen: https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope
- DeepSeek: https://api-docs.deepseek.com/
- Gemini: https://ai.google.dev/gemini-api/docs/openai
- OpenAI: https://platform.openai.com/docs/api-reference/chat

O laboratório não acessa abas ou sessões de chats já iniciadas. O modelo de cada papel será o configurado na API, com novo contexto. A opção de primeira mensagem Q permite iniciar uma nova rodada experimental a partir de texto já produzido; não reconstitui conversas anteriores. Não misture resultados das duas condições sem identificá-las.

## Protocolo

A cada rodada: Q → G (registro Q) → D → G (registro D) → C (auditoria). Q e D devem produzir um envelope JSON com dois campos: message (comunicação literal) e public_summary (breve resumo público de decisões, justificativas e dúvidas). D recebe somente message de Q e a documentação; Q recebe somente message de D, além do briefing inicial. G recebe exatamente os mesmos campos message que a dupla, na mesma ordem, e a documentação. C recebe também os resumos públicos separados, laudos, documentação e briefing. O operador vê ambos e pode exportar os registros. Se o envelope estiver ausente ou inválido, a execução para sem transmitir a resposta; o texto visível rejeitado fica em rejected.jsonl para inspeção. A validação estrutural não garante que o próprio modelo não escreva explicações dentro de message. Nenhum laudo é enviado à dupla. Se houver intervenção do operador, pause, selecione o destinatário e registre a mensagem.
 
- Cada comunicação literal é armazenada com SHA-256, modelo, rodada, destino lógico e contagem informada pelo provedor. Campos privados de raciocínio não são requisitados nem encaminhados. O resumo público é solicitado explicitamente e nunca encaminhado ao interlocutor ou ao notário.
- A documentação é congelada no início da execução. Manifesto inclui hashes, limites, prompts e configurações não secretas.
- Limites: rodadas, chamadas (incluindo tentativas que falham), tokens máximos solicitados por resposta e total informado pelos provedores. Verificação entre chamadas; o total pode ultrapassar o limiar na última chamada, e alguns provedores podem omitir contagens. **Não é limite monetário nem garantia de consumo máximo.** Configure orçamento no fornecedor.
- O eco bilateral consecutivo pausa automaticamente depois da rodada. Isso é comparação literal por hash, não teste de equivalência semântica.
- Não há retries automáticos. Em caso de erro, corrija credenciais/configuração (alteração de configuração exige novo processo/run) e retome se possível.
- A execução é sequencial para facilitar reprodução. Os laudos não são juiz automático nem geram correções normativas.
- O código produzido não é executado automaticamente; baixe o texto e inspecione-o antes de executar. A ferramenta não concede acesso ao disco ou ao shell aos modelos.

## Registros e limitações

lab/runs/ guarda cada execução. Exportar ZIP contém manifesto, documentos, histórico completo das entradas e respostas, eventos e intervenções. Os registros podem incluir requisitos privados; revise antes de compartilhar. Arquivos de configuração e execuções são ignorados no Git. O servidor é somente loopback (não exponha na Internet); as chaves permanecem no ambiente e são usadas apenas em HTTPS para os endpoints configurados localmente. Não configure endpoints que não controla/confia.

Pausa/retomada funciona enquanto o processo está vivo. Se o servidor fechar, os registros persistem, mas o MVP não retoma automaticamente uma sessão gravada. Abra novo experimento ou use o histórico para comparação. Blocos de código cercados de D (HTML, JS, CSS, JSON, TS, SVG e Python) são extraídos com nomes gerados localmente e disponibilizados para download, sem execução. O texto original permanece no registro. Revise arquivos e relacione os nomes antes de executar.

## Testes

```bash
python -m unittest discover -s lab -v
```

Testes simulados cobrem isolamento, roteamento literal, pausa/retomada, intervenção, limites, eco, mensagem inicial e tratamento de falhas. Integração real depende de credenciais e modelos disponíveis; não foi validada com chaves reais.
