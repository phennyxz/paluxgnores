# Referência histórica 0001 — trabalho com Gemini

Registro consolidado do artigo fornecido pelo autor em 25/12/2026. Esta é uma síntese documental, não uma transcrição literal nem uma fonte normativa. As decisões posteriores em SPEC.md prevalecem. A seção 9 registra a recuperação documental de 26/12/2026.

## 1. Visão geral
Pãluxgnores (“nossa luz do saber”) foi descrito como conlang morfo-semântica hierárquica, representação estruturada de pensamento e conhecimento, com encapsulamento de ontologia, referência, conceito, modificação, sintaxe, tempo/aspecto e lógica. Objetivos: compressão semântica, redução de partículas externas, explicitação de relações e escalabilidade lexical. Analogias históricas: Ithkuil e TCP/IP. Inventário fonêmico, testes de ambiguidade e padronização ainda abertos.

## 2. Arquitetura histórica
`Pc + PV + raiz + [mod] + (i) + sc1 + SV + sc2`.
Pc: eixo ontológico; PV: pessoa/número/agência; raiz: núcleo conceitual; mod: especialização opcional; i: transição fonética; sc1: papel sintático/subordinação; SV: tempo/aspecto; sc2: modo discursivo.
**CONFLICT:** a descrição exclusiva de sc1/sc2 foi corrigida pelo autor; ambas têm o mesmo papel geral. A opcionalidade de mod foi expressamente rejeitada pelo autor em 26/12/2026; a omissão de consoante foi resolvida mediante H em sc1. Ver N01, N05 e N08.

## 3. Fonologia
Eixos citados: P/B (existência/posse), K/G (transformação/estabilidade), F/V (emissão/recepção). Outra listagem: ParB / PK / GD / TF / VH / XL / RM / NS / Z. Não canonizadas. Inserção fonética i e separação de sc1/sc2 por SV buscam facilitar pronúncia sem alterar significado.

## 4. Tabelas históricas (não normativas)
- PV candidato A: a=eu, o=você, e=isto/ela, ai=nós.
- PV candidato B (posteriormente confirmado em N10): a=eu, ã=nós, e=tu, ê=vocês, o=ele, ô=eles, i=neutro, u=indefinido.
- SV histórico: e=presente, i=passado, o=futuro, a=atemporal, u=contínuo. **CONFLICT:** substituído quanto à classificação pela decisão de seis tempos; grafias não definidas.
- sc2 histórico: m=afirmação, p=pergunta, n=negação, z=neutro/herdado.
- sc1 histórico: s=sujeito, o=objeto; [PROV] c=causa/meio, q=qualificador/alvo, z experimental. O uso de o como consoante requer revisão.
- Raízes iniciais citadas: vid, stru, log, fac, viv, pact.
- Modificadores exemplificados: al=macro, in=micro, or=iterativo, an=sintético/artificial.
- Raízes [PROV]: sal, dic/vox, sent, cur, part, cod, mem, cap, err, disc, aud, cres, lud, pont, grat, it, cr.

## 5. Escopo histórico (a revisar)
Primeira palavra fixa tempo, modo e direção discursiva; demais herdam, qualificam, restringem ou complementam. Coerência modal local/global, redundância enfática, árvore de dependência com papel sc1 e núcleo direto. Ordem interpretativa proposta: sc2 global, SV global, sc1, raiz/mod, prefixo. Frases mínimas, padrão ou redes hierárquicas. A proibição histórica de contradição modal requer revisão para proposições subordinadas negativas em enunciados afirmativos.

## 6. Comparações e aplicações
Comparação com línguas naturais e ASD-STE100: o primeiro objetivo é estruturar relações na morfologia, não apenas restringir vocabulário operacional. Aplicações potenciais: logs, bases de conhecimento, comunicação entre sistemas e representação intermediária. Menor naturalidade cotidiana é hipótese histórica, não resultado homologado.

## 7. Experimentos históricos
Roteiro de dez turnos: saudação, estado/pergunta, contexto, propósito, checagem, negação/contraste, convite, causa, metáfora, fechamento. Blindagem de contexto proposta para testar retenção semântica.
Exemplos não homologados:
- “Isto é um teste da colang pãluxgnores.” → Pesinosem Felogioz Geconlangoz Gepãluxgnoresoz.
- “Não é preciso acertar tudo; errar faz parte de aprender.” → Pufacisan, Puerrazen. Tadiscaz.

## 8. Roteiro histórico
SPEC.md, CHANGELOG.md; grammar/morphology.md, phonology.md, scope-and-trees.md; tables/pv-candidates.csv, sv-sc.csv, lexicon-core.csv; experiments/10-turn-script.md, translations.md; rfcs/0001-pv-canon.md.
Propostas: etiquetar novas regras/raízes como PROV ou RFC até aprovação; lint de coerência modal e registro de divergências entre exemplos e especificação. A política de lint depende da revisão da semântica modal.

Nenhuma tabela ou exemplo acima é automaticamente canônico; a tabela PV B é vigente por confirmação direta independente do autor, registrada em N10.

## 9. Recuperação documental — 26/12/2026

Os PDFs são registros de conversas fornecidos pelo autor, não fontes normativas por si sós. As páginas indicam a paginação dos PDFs recebidos. Foram recuperadas especialmente as declarações diretas do autor, distinguindo-as de propostas dos modelos. Os PDFs integrais não foram publicados neste repositório.

| Fonte histórica | Página(s) | Evidência / estado |
|---|---|---|
| Sistema fonético binário.pdf | 1–2 | N09, estrutura e pares explicitamente apresentados pelo autor |
| Tabela de Prefixos.pdf | 13, 18 | N09–N10: pares, CV, tabela pv, relação da referência com o conceito |
| Sistema fonético binário.pdf | 52–56 | N01, N12: refinamento conceitual e orientação cognitiva; leitura anterior de mod opcional corrigida pelo autor nesta consolidação |
| Tabela de Prefixos.pdf | 45, 62 | N02, N12: origem conceitual e repertório aberto, ordem raiz/mod |
| Sistema fonético binário.pdf | 119–130, 139 | N11, N14–N15: relação, escopo local/global, redundância e tendência semântica entre posições; exemplo explicitamente ilustrativo |
| Sistema fonético binário.pdf | 163 | N03–N04: separação por sv e i de acomodação |
| Tabela de Prefixos.pdf | 89–90 | N13: recordação do autor sobre h e i; separação vocálica por h descrita pelo modelo, critérios a confirmar |
| Análise do Pãluxgnores.pdf | 6 | N05–N07: sete elementos, mesma natureza de sc1/sc2, seis tempos |
| Conversa de consolidação de 26/12/2026 (posterior aos PDFs) | — | N01, N05, N08: mod obrigatório; sem omissão de sc1, H neutralizado quando somente sc2 é expressivo |
| Sistema fonético binário.pdf | 169–173 | Proposta de siglas geográficas/modificadores; módulo LOC adicional sugerido pela IA, não homologado |
| Tabela de Prefixos.pdf | 85–88 | Tabelas de pc propostas e inventário corrigido; valores ainda não homologados |
| Tabela de Prefixos.pdf | 91–93 | Exemplos antigos e ilustrativos; não homologados |
| Tradução de Experimento - Google Gemini.pdf | 1–2, 39–41 | Traduções provisórias e conflitos declarados de tabelas |
| Análise do Pãluxgnores.pdf | 7–15 | Registro de teste com Dora e solicitação de auditoria |
| Tabela de Prefixos.pdf | 116–125 | Testes com Qwen e Copilot relatados pelo autor, respostas e avaliações preliminares |

### 9.1. Tabelas consonantais — proposta não homologada

Uma das últimas propostas registradas em Tabela de Prefixos.pdf, pp. 86–87, foi:

| Par | Primeiro polo proposto | Segundo polo proposto |
|---|---|---|
| B/P | ser/existir | possuir/conter |
| K/G | receber | fornecer |
| D/T | transformar | preservar |
| F/V | interno | externo |
| H/X | causar | resultar |
| L/R | integrar | diferenciar |
| M/N | conhecer | desconhecer |
| S/Z | potencial | realizado |

O autor criticou atribuições que usurpavam as funções do sufixo. A tabela é material de trabalho, não resultado de homologação. Outras versões distribuíram os eixos de modo diferente; a lista de pares fonéticos em N09 não implica que estas atribuições sejam todas válidas.

### 9.2. Escopo e exemplos ilustrativos

O autor usou `damakeped pehomeved` para ilustrar “eu construirei uma casa para ele” em Sistema fonético binário.pdf, esclarecendo que as relações eram hipotéticas. A variante `damakeped pehomevot` ilustra um termo local com pergunta e referência temporal própria. Não extrair tabelas canônicas desses exemplos: `pe`, por exemplo, não indica terceira pessoa segundo a tabela vigente de pv. A regra geral recuperada é a existência de escopo local sob o termo principal (N14), não a homologação das palavras ilustrativas.

### 9.3. Experimentos

Foram registrados testes com Dora (conversa conduzida com Gemini), Qwen e Copilot. Observou-se reconhecimento de raízes, tentativas de recuperação estrutural, interpretação contextual, decomposição e imitação comunicativa; os resultados não demonstram domínio gramatical nem permitem comparação quantitativa controlada. Cartas, respostas e traduções devem permanecer experimentais até auditoria individual com a especificação vigente.

### 9.4. Outras fontes do conjunto histórico

Também foram fornecidos Regras do Pãluxgnores.pdf, Resumo do projeto.pdf, Pãluxgnores_ Governança de Repositório - Google Gemini.pdf, Pãluxgnores_ Consolidação e Próximos Passos - Google Gemini.pdf, Análise Técnica do Pãluxgnores - Google Gemini.pdf, O Pãluxgnores - Google Gemini.pdf e Pãluxgnores_ Linguagem de Programação do Pensamento - Google Gemini.pdf. São material de contexto e discussão, não homologação automática de tabelas, classificações linguísticas, interpretações sobre o projeto ou alegações de originalidade/desempenho.

## 10. Consolidação das tabelas sufixais de trabalho

O autor aprovou o prosseguimento documental com TSC e TSV. Em [TSC](tables/tsc.md) foi registrada a proposta unificada das 16 consoantes em oito eixos, preservando a confirmação direta de D/T e H neutralizado. Em [TSV](tables/tsv.md) foram registrados os seis tempos citados pelo autor e duas referências especiais i/u; a correspondência individual é uma reconstrução de trabalho, não transcrição literal de uma tabela histórica homologada.

Sistema fonético binário.pdf, pp. 35–43, 81–90 e 139–143, registra propostas sufixais anteriores, incluindo K negação, D indicação, T interrogação, H neutralização e alternativas de papéis relacionais. As atribuições anteriores de K consequência, H principal, Z imperativo ou contexto, N objeto ou neutralização não são acumuladas automaticamente à TSC vigente de trabalho. A p. 30 enumera os seis tempos; a p. 82 propõe os quatro pares vocálicos temporais com valores parcialmente divergentes. A TSV documenta essas diferenças explicitamente.

## 11. Recuperação e adoção da TPC inicial

A [TPC](tables/tpc.md) recupera a proposta recorrente de Sistema fonético binário.pdf, pp. 76–79, 87–88 e 137–138, posterior à advertência explícita do autor na p. 70 para não usurpar as funções do sufixo. A versão de Tabela de Prefixos.pdf, pp. 81–87, apresenta alternativas (K/G receber/fornecer; D/T transformar/preservar; H/X causar/resultar, entre outras). Pãluxgnores_ Consolidação e Próximos Passos - Google Gemini.pdf, pp. 1–2, chega a inverter B/P em relação à proposta adotada; tais alternativas permanecem históricas, não se acumulam à tabela de trabalho.

Na conversa de consolidação posterior, o autor reconheceu M/N como interioridade/exterioridade operacionais quando comparados com meio/objeto na TSC, advertiu que potencial/realizado em S/Z poderia se sobrepor ao tempo da TSV e aceitou a matriz inicial com definir/variar. N17 registra a adoção documental; não se afirma homologação integral dos usos e combinações. [TPV](tables/tpv.md) reproduz a tabela normativa de N10, sem criar novas atribuições.

## 12. Admissão lexical e referencial — 27/12/2026

O autor confirmou a importação da sonoridade e conceito segundo a ótica articulatória de um falante do idioma, em vez de exigir a grafia estrangeira. Esta decisão complementa N02, N09 e N12. A proposta histórica de siglas geográficas (Sistema fonético binário.pdf, pp. 169–173) foi retomada, ponderando sobre a incompatibilidade de caracteres em alguns códigos. O autor optou por abreviações portadas e aceitou também os nomes completos, mantendo a possibilidade de associar referências externas como metadados do léxico. Não foi aprovado módulo LOC adicional, exceção ortográfica geral ou substituição automática de letras ISO.

A [tabela inicial de raízes e modificadores indicados](lexicon/initial.md) preserva o repertório discutido e registra propostas de formas assimiladas, distinguindo candidatos e casos pendentes; fontes históricas indicadas no próprio arquivo. [Referências geográficas e linguísticas](lexicon/references.md) reúne candidatos da discussão posterior e hipóteses de desambiguação. A autorização para publicar os documentos não homologa automaticamente cada candidato.
