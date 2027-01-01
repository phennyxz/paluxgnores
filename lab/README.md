# Pãluxgnores Lab

Orquestrador local de experimentos multiagente. **Não modifica a gramática**, não declara nenhum léxico homologado e não é um parser. A ferramenta mantém separadas as mensagens visíveis de Qwen (Q), DeepSeek (D), Gemini (G) e ChatGPT/API OpenAI (C).

## Executar

1. Clone o repositório e instale Python 3.10+ (sem pacotes adicionais).
2. No Xubuntu, execute na raiz: `bash lab/lab.sh` (ou `python3 lab/server.py`).
3. Abra **http://127.0.0.1:8765** no navegador.
4. O formulário vem preenchido com Mina Defender. Crie um experimento em modo **Simulação**, clique em "Uma rodada" ou "Executar / retomar". Nenhuma chamada externa é feita nesse modo. O texto fictício não constitui evidência linguística.
5. Escolha Chrome para continuar chats existentes, ou API para novos contextos. O processo fica rodando no seu computador, e pode ser acompanhado no navegador. Pausar ou encerrar espera a chamada em andamento; não cancela cobrança já iniciada.

## Modo Chrome — continuar as quatro conversas

Este modo usa a extensão local Manifest V3 em `lab/chrome-bridge/`, sem copiar cookies ou senhas e sem abrir uma porta de depuração do Chrome. Usa o servidor local padrão (porta 8765).

1. Execute `bash lab/lab.sh` e abra **http://127.0.0.1:8765**.
2. No Chrome do Xubuntu, abra `chrome://extensions`, ative o modo do desenvolvedor, clique em **Carregar sem compactação** e selecione a pasta `lab/chrome-bridge`. Fixe a extensão Pãluxgnores Bridge na barra.
3. Abra as quatro conversas existentes nas suas contas logadas. Não são necessárias chaves de APIs neste modo. Copie as URLs exatas (uma aba por URL; não use links de compartilhamento ou página inicial).
4. No Lab, escolha **Chrome — conversas existentes**, cole as quatro URLs e defina as rodadas (até 200) e chamadas principais (até 1.000). Se houver uma mensagem D→Q anterior ainda não entregue, pode colá-la no campo próprio; caso prefira usar uma mensagem Q já pronta, use a semente. Nunca preencha ambos. Clique em **Criar experimento** (ainda não envia).
5. No Lab, clique em **Mostrar chave da extensão**. Abra a extensão, cole a chave e clique em **Parear**. A chave é exclusiva da ponte local, não é uma chave de login. Não compartilhe. Ela fica salva no computador, em `lab/bridge.key` (arquivo ignorado pelo Git) e no armazenamento privado da extensão. Não use uma porta diferente de 8765 com a extensão.
6. Na extensão, clique em **Validar as quatro URLs do Lab**. Autorize as permissões de site solicitadas pelo Chrome, confira a prévia de cada última resposta e clique em **Autorizar conversas validadas**. Se algum seletor não funcionar, abra a aba correspondente e selecione o papel pelo menu da extensão. Use **Selecionar elemento na página** para calibrar visualmente o editor, botão enviar, bloco de resposta ou botão parar, ou edite os seletores CSS manualmente. Valide e autorize individualmente. O código exige URL exata e aba única; embora as permissões do Chrome sejam por domínio, a extensão só atua nas conversas autorizadas. Se o site esconde o botão enviar quando o editor está vazio, pode criar um rascunho temporário para validar e apagá-lo antes de iniciar.
7. Volte ao Lab. Execute **Uma rodada** primeiro. Cada papel recebe uma única configuração inicial separada que pede a confirmação `PRONTO` (até quatro interações extras, fora das 1.000 chamadas principais). Por padrão, os documentos não são reenviados: confirme que os chats têm a mesma versão. Marque a opção de reenvio caso necessário. Em seguida, somente as comunicações separadas do envelope JSON são roteadas para Q/D/G; C recebe também os resumos e laudos.
8. Depois de conferir o registro, clique **Executar / retomar**. Não escreva manualmente nas abas durante a execução. Deixe o Chrome e o Python abertos. O campo rodadas define teto, não obrigação de completar todas as rodadas.

As interfaces de terceiros mudam; os seletores iniciais são sugestões e o navegador real deve ser validado por você. A extensão usa somente o DOM visível da aba e as permissões concedidas; não acessa senhas, cookies, endpoints internos, raciocínio privado ou abas de outros sites. Se houver autenticação expirada, CAPTCHA, limite de uso, resposta ambígua, rascunho, falha de seletor ou tempo limite, a execução para/aguarda e **não contorna restrições do serviço**. Use somente conforme os termos dos provedores. A conclusão pela estabilidade do texto e ausência do botão parar é uma heurística, não uma garantia de resposta completa; inspecione a primeira rodada real.

### Retomar após desligar

Os experimentos ficam na lista **Experimentos salvos**. Selecione, abra e retome manualmente. Os checkpoints registram o estágio exato (Q, laudo Q, D, laudo D ou C) e os contextos. A extensão mantém o pareamento e as autorizações; abra as mesmas conversas no Chrome. Não é possível confirmar automaticamente o que ocorreu durante uma interrupção de comunicação. Se o estado estiver **Envio incerto**, confira a aba: recupere a resposta visível já terminada (JSON para Q/D; laudo para G/C) ou autorize explicitamente o reenvio somente se apropriado. Se a extensão também reteve tarefa interrompida, use **Esquecer tarefa local interrompida** apenas depois de confirmar que a geração cessou. Não envie duplicatas. Uma configuração inicial interrompida deve ser confirmada/repetida explicitamente, não importada como turno.
 
Para uma intervenção no modo Chrome, pause e use a própria aba (registre a intervenção separadamente no relatório); o modo API permite a intervenção registrada pela interface. O Lab não injeta explicações na mensagem literal do interlocutor.

## Chaves e modelos reais (modo API)

Copie lab/config.example.json para lab/config.json. Os quatro endpoints utilizam o formato Chat Completions compatível com OpenAI; configure modelo e endpoint de acordo com sua conta. Os exemplos de modelos são apenas sugestões editáveis, **não correspondem necessariamente aos modelos da interface de chat**. Para Qwen, prefira o endpoint específico de seu workspace/região na Alibaba Cloud. As contas e assinaturas de chat não garantem saldo de API.

Defina as chaves no ambiente do processo, sem colocá-las no código, no formulário, no repositório ou no histórico. Linux/macOS (em cada linha, leia a chave sem eco no terminal):

```bash
read -rs QWEN_API_KEY; export QWEN_API_KEY
read -rs DEEPSEEK_API_KEY; export DEEPSEEK_API_KEY
read -rs GEMINI_API_KEY; export GEMINI_API_KEY
read -rs OPENAI_API_KEY; export OPENAI_API_KEY
python3 lab/server.py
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

No modo API, o laboratório não acessa as sessões web existentes. O modelo de cada papel será o configurado na API, com novo contexto. A opção de primeira mensagem Q permite iniciar uma nova rodada experimental a partir de texto já produzido; não reconstitui conversas anteriores. Não misture resultados das duas condições sem identificá-las.

## Protocolo

A cada rodada: Q → G (registro Q) → D → G (registro D) → C (auditoria). Q e D devem produzir um envelope JSON com dois campos: message (comunicação literal) e public_summary (breve resumo público de decisões, justificativas e dúvidas). D recebe somente message de Q e a documentação; Q recebe somente message de D, além do briefing inicial. G recebe exatamente os mesmos campos message que a dupla, na mesma ordem, e a documentação. C recebe também os resumos públicos separados, laudos, documentação e briefing. O operador vê ambos e pode exportar os registros. Se o envelope estiver ausente ou inválido, a execução para sem transmitir a resposta; o texto visível rejeitado fica em rejected.jsonl para inspeção. A validação estrutural não garante que o próprio modelo não escreva explicações dentro de message. Nenhum laudo é enviado à dupla. Quando houver intervenção do operador, pause. A intervenção pelo Lab está disponível no modo API/simulação.
 
- Cada comunicação literal é armazenada com SHA-256, modelo, rodada, destino lógico e contagem informada pelo provedor. Campos privados de raciocínio não são requisitados nem encaminhados. O resumo público é solicitado explicitamente e nunca encaminhado ao interlocutor ou ao notário.
- A documentação é congelada no início da execução. Manifesto inclui hashes, limites, prompts e configurações não secretas.
- Limites: até 200 rodadas e 1.000 chamadas principais (incluindo tentativas que falham), tokens máximos solicitados por resposta e total informado pelos provedores API. O Chrome não fornece contagem de tokens neste MVP e tem quatro configurações iniciais adicionais. Verificação entre chamadas; o total pode ultrapassar o limiar na última chamada, e alguns provedores podem omitir contagens. **Não é limite monetário nem garantia de consumo máximo.** Configure orçamento no fornecedor.
- O eco bilateral consecutivo pausa automaticamente depois da rodada. Isso é comparação literal por hash, não teste de equivalência semântica.
- O auditor pode indicar `LAB_STATUS: COMPLETE` ou `LAB_STATUS: BLOCK` na última linha. O laboratório pausa para verificação pelo operador: não considera o jogo funcional sem teste. O envelope JSON inválido é bloqueado, mas não há detector confiável de todo texto fora do Paluk em um campo válido.
- Não há retries automáticos. Em caso de erro, corrija credenciais/configuração (alteração de configuração exige novo processo/run) e retome se possível.
- A execução é sequencial para facilitar reprodução. Os laudos não são juiz automático nem geram correções normativas.
- O código produzido não é executado automaticamente; baixe o texto e inspecione-o antes de executar. A ferramenta não concede acesso ao disco ou ao shell aos modelos.

## Registros e limitações

lab/runs/ guarda cada execução. Exportar ZIP contém manifesto, documentos, histórico completo das entradas e respostas, eventos e intervenções. Os registros podem incluir requisitos privados; revise antes de compartilhar. Arquivos de configuração e execuções são ignorados no Git. O servidor é somente loopback (não exponha na Internet); as chaves permanecem no ambiente e são usadas apenas em HTTPS para os endpoints configurados localmente. Não configure endpoints que não controla/confia.

Checkpoints permitem reabrir uma sessão gravada após fechar o servidor. A retomada é manual por segurança e chamadas de resultado incerto exigem reconciliação. A lista exibe as últimas 80 mensagens, e o ZIP preserva todas. Blocos de código cercados de D (HTML, JS, CSS, JSON, TS, SVG e Python) são extraídos com nomes gerados localmente e disponibilizados para download, sem execução. O texto original permanece no registro. Revise arquivos e relacione os nomes antes de executar.

## Testes

```bash
python3 -m unittest discover -s lab -v
node lab/test_extension.js
```

Testes simulados cobrem 200 rodadas/1.000 chamadas, isolamento, roteamento literal, pausa/retomada, recuperação incerta, validação de URLs, fila de ponte, limites, eco, JSON e tratamento de falhas. O teste Node usa DOM simulado e testa envio literal, bloqueio de rascunho e mudança de URL. A integração HTTP da ponte foi testada com respostas fictícias. Nenhuma conta real foi acessada nem API paga acionada. A extensão e os seletores precisam ser testados nas quatro interfaces reais antes de rodar sem acompanhamento.

### Bridge 0.2.2 — diagnóstico de editor e envio

A validação agora exige exatamente um campo realmente editável, inclusive quando o seletor aponta para um contêiner com um único editor interno. Mostra o tipo/ID do elemento e o tamanho de eventual rascunho. Não é necessário deixar texto de teste no editor: se o botão de envio só aparecer depois de digitar, o worker o verifica antes de clicar. Um rascunho real nunca é apagado automaticamente.

Falhas confirmadas antes do clique exibem participante, etapa e instrução de correção; o Lab mantém a rodada e permite retomar sem repetir as etapas concluídas. Falhas após tentativa de clique ou interrupções sem confirmação continuam exigindo recuperação explícita. Para instalações existentes, atualize o Lab, reinicie o servidor, recarregue a extensão em chrome://extensions e valide novamente as quatro abas. Não exclua a pasta runs.

### Bridge 0.2.3 — seletores pendentes e autorização

Alterações manuais nos seletores são salvas como rascunho do papel e usadas tanto na validação individual quanto na coletiva, sem substituir a autorização anterior até o clique explícito de autorizar. A extensão exibe o editor autorizado e informa se há alteração pendente. A autorização coletiva substitui as autorizações anteriores apenas pelos papéis efetivamente validados no teste atual; editar um seletor invalida a validação anterior. A validação não envia mensagem.


### Bridge 0.2.4 — editor rico do Gemini e respostas dinâmicas

No editor Quill, a verificação literal aceita, além do texto visível idêntico, a reconstrução das linhas de parágrafos simples do DOM. A formatação visual pode duplicar quebras de linha ou acrescentar uma quebra de layout no fim. O conteúdo lógico ainda precisa coincidir integralmente (inclusive espaços, Unicode e linhas vazias); alterações reais continuam bloqueadas antes do clique. O teste é repetido imediatamente antes do envio.

O seletor de uma resposta individual do Gemini (por exemplo, um ID começando por `#model-response-message-content_`) não acompanha a próxima resposta. Use `model-response [id^="model-response-message-content"]` no campo Resposta do assistente, valide a prévia e autorize novamente; o seletor visual prefere esse padrão quando identifica o bloco correspondente. Após atualizar e recarregar a extensão, preserve e limpe manualmente qualquer rascunho rejeitado antes da validação; não clique em enviar manualmente. Retome a etapa pendente no Lab, sem criar outro experimento. Se a conversa estiver bloqueada pelo provedor, resolva o acesso pelos meios oficiais antes de retomar.

### Bridge 0.2.5 — detecção de conversas e turnos ChatGPT/Gemini

A validação coletiva usa os seletores padrão atualizados para URLs novas de ChatGPT e Gemini, exceto quando há um rascunho explícito de calibração. O botão **Restaurar seletores padrão do papel** permite substituir manualmente seletores antigos (ainda é necessário validar e autorizar). Qwen e DeepSeek mantêm os seletores calibrados. O Gemini reconhece também o ícone de envio arrow_upward; o ChatGPT inclui alternativas do editor e controla a verificação literal em parágrafos simples ProseMirror.

A validação e a execução agrupam as respostas pelo turno de assistente (model-response no Gemini, data-message-author-role no ChatGPT), em vez de contar fragmentos Markdown. A Bridge exige um novo turno após o clique, ignora blocos identificados como widgets de pensamento e reinicia o período de estabilidade quando a geração está ativa. Isso evita capturar a resposta anterior ou finalizar durante uma pausa da geração. Se o DOM trocar/virtualizar turnos sem aumentar a contagem, a captura pode expirar de forma conservadora; faça a recuperação explícita no Lab. A detecção de conclusão continua heurística e exige validação na interface real. Não há alteração no protocolo E02, nas permissões, nas regras de URL exata ou no conteúdo linguístico.

### Bridge 0.3.0 — detector adaptativo compartilhado

A validação e o envio agora chamam o mesmo detector `chrome-bridge/detector.js`, injetado no mundo isolado da extensão. A seleção parte dos elementos visíveis e editáveis, dos atributos semânticos (aria-label, título, data-testid, papel e tipos), dos ícones reconhecidos, da proximidade do compositor e de dicas CSS do papel. Cada candidato é pontuado. Um candidato ausente ou ambíguo impede o clique; não se usa posição isoladamente para clicar em um botão sem rótulo. Controles de voz, anexos, cópia, busca e o botão de parar não são tratados como envio. Uma dica manual de envio sem rótulo só é aceita quando única e próxima do editor. A detecção de geração aceita controles de parada reconhecidos e marcadores de streaming/aria-busy no turno.

**Após atualizar:** pause o Lab e aguarde qualquer geração, reinicie o servidor, recarregue a extensão no Chrome, abra as quatro conversas e clique em **Validar as quatro URLs do Lab** e **Autorizar conversas validadas**. A versão exige nova autorização de todos os papéis. Dicas antigas do ChatGPT e Gemini são guardadas como referência no armazenamento local e os padrões adaptativos são usados na primeira abertura; os rascunhos/dicas do Qwen e DeepSeek são preservados. O botão **Restaurar detecção automática do papel** permite voltar às dicas padrão. A seleção visual é opcional, pode ativar a conversa configurada e confirma a persistência da dica. Se não houver botão enviar no editor vazio, ele será procurado novamente depois de inserir o texto. Não é preciso selecionar o botão de parada enquanto ele está oculto.

O worker acompanha mutações do DOM e reavalia o editor e o botão imediatamente antes do clique. O texto continua sendo comparado literalmente (incluindo quebras de linha lógicas do editor rico). A captura exige um turno novo ou uma identidade nova de turno quando a lista é virtualizada; respostas antigas ou iguais não são confundidas pelo conteúdo. A estabilidade de 10 segundos sem indicador de geração é uma heurística e não uma prova de finalização. Se a interface não expuser um novo turno reconhecível ou um editor/controle inequívoco, a Bridge pausa em vez de arriscar envio/captura. Não há cliques automáticos em voz, parar, anexar, nem reenvio após uma tentativa incerta.

Se a validação falhar, abra **Diagnóstico técnico do detector** → **Copiar diagnóstico técnico**. O relatório inclui candidatos, pontuação e contagem de turnos/blocos; não inclui o texto das mensagens, rascunhos, a chave de pareamento nem cookies. A prévia separada permanece local e deve ser verificada pelo operador. Em caso de tarefa incerta, use a recuperação explícita já existente; não apague registros nem repita o envio indiscriminadamente.

Testes locais:
```bash
node lab/test_detector.js
node lab/test_extension.js
```

O primeiro exercita o detector compartilhado em DOMs sintéticos dos quatro papéis; o segundo simula a máquina de estados de envio/recepção e a configuração do popup. São testes de regressão, não homologação das interfaces reais. O protocolo E02 e o servidor de orquestração não mudaram.

### Bridge 0.3.1 — resposta do ChatGPT observada no navegador do operador

A validação 0.3.0 reconheceu o campo de entrada do ChatGPT, mas não encontrou nenhum turno de resposta. A inspeção visual do DOM fornecida pelo operador mostrou que a resposta completa usa um contêiner com dois atributos específicos, em vez das classes e marcadores de turno usados pelas interfaces anteriores. O detector agora reconhece esse par observado, extrai a resposta completa sem depender das classes geradas e utiliza a identidade da mensagem para distinguir respostas sucessivas e remontagens do mesmo turno. A seleção visual também prefere os atributos estáveis do contêiner, sem fixar o ID individual da mensagem. As alternativas anteriores continuam disponíveis. Foram adicionadas oito asserções de regressão baseadas nessa estrutura. Ainda é necessário validar o envio e a recepção de uma rodada na interface real. Recarregue a extensão e valide as quatro URLs novamente; não é necessário apagar os experimentos salvos.

### Bridge 0.3.2 — não finalizar prematuramente um envelope da rodada

O primeiro registro rejeitado apresentado pelo operador continha somente o prefixo do JSON, terminando no meio da string `message`, enquanto a interface posteriormente exibia uma resposta mais longa. Isso é compatível com uma pausa de streaming que não foi identificada pelo botão de parada ou com uma captura parcial do bloco. Nas comunicações de rodada de Qwen e DeepSeek, a Bridge acrescenta uma verificação de sintaxe JSON como sinal de conclusão. Uma resposta sintaticamente válida mantém a janela de estabilidade de 10 segundos; uma resposta inválida aguarda 60 segundos contínuos sem alteração ou sinal de geração antes de ser registrada. O prazo global permanece oito minutos. A resposta capturada é enviada ao Lab exatamente como foi lida; nenhum JSON é reparado, completado ou traduzido automaticamente. O validador estrito do servidor continua responsável por rejeitar e registrar envelopes inválidos. Configurações iniciais (`PRONTO`) e turnos do notário/auditor não exigem JSON. Essa mitigação evita finalizar cedo em pausas simuladas de streaming; a captura completa ainda deve ser verificada na interface real, pois uma seleção de bloco incorreta pode permanecer incompleta mesmo após a espera adicional.

Em uma execução já bloqueada, preserve os arquivos e não reenvie automaticamente. Para recuperar uma resposta já concluída, o operador pode copiar o texto original e usar a recuperação existente, registrando a intervenção; caso haja violação da condição linguística, avalie a continuidade como rodada fora do protocolo.

### Bridge 0.3.3 — controles localizados e evidência de homologação

O detector compartilhado reconhece também rótulos localizados de envio/parada (incluindo `发送` e `停止`) e atributos `aria-label` em ícones, mantendo a exigência de controle semântico ou dica manual única próxima ao editor. Isso cobre a falha observada de envio do DeepSeek sem liberar cliques genéricos em voz, anexos ou parada.

Esta versão ainda não declara homologação real. Fixtures DOM e testes de ponte são regressões automatizadas; a evidência exigida continua sendo três rodadas consecutivas, com quatro conversas reais separadas do E02 formal, registradas pelo operador após validar as quatro abas no Chrome.
