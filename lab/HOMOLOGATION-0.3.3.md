# Registro de homologação — Pãluxgnores Lab Bridge 0.3.3

Data do registro: 2027-01-01
Branch: `feat/paluxgnores-lab`

## Resultado

Homologação real **pendente**. Não foi declarado sucesso: não havia uma sessão Chrome operadora acessível neste ambiente para ler o DOM das quatro conversas nem para executar as três rodadas consecutivas exigidas.

## Falhas e correções

- DeepSeek: o detector dependia de rótulos de envio/parada em inglês/português. Foram adicionados rótulos localizados (`发送`, `停止`) e `aria-label` de ícones, sem aceitar botão genérico não calibrado.
- Qwen/DeepSeek: a proteção contra captura prematura de envelopes JSON da 0.3.2 foi preservada; JSON inválido aguarda a janela conservadora e o texto original continua sendo rejeitado pelo servidor, sem reparo.
- ChatGPT/Gemini: detecção por turno, identidade de resposta, bloqueio de duplicidade e reavaliação antes do clique foram preservados.

## Evidências automatizadas

- `node lab/test_detector.js` — passou.
- `node lab/test_extension.js` — passou.
- `python3 -m unittest discover -s lab -v` — 15 testes passaram.
- `git diff --check` — passou.

Esses testes são regressões locais/sintéticas e não contam como homologação real.

## Evidência real necessária antes da publicação

Com o Lab pausado, o operador deve abrir as quatro conversas de teste separadas do E02 formal, recarregar a extensão 0.3.3, autorizar as quatro URLs e registrar três rodadas consecutivas. Cada rodada deve mostrar um novo turno capturado em Qwen, DeepSeek, Gemini e ChatGPT, incluindo o envelope JSON completo de Q/D, sem clique manual, envio duplicado, controle incorreto, CAPTCHA contornado ou acesso a cookies/endpoints privados.
