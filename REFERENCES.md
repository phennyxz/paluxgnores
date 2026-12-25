# Referência histórica 0001 — trabalho com Gemini

Registro consolidado do artigo fornecido pelo autor em 25/12/2026. Esta é uma síntese documental, não uma transcrição literal nem uma fonte normativa. As decisões posteriores em SPEC.md prevalecem.

## 1. Visão geral
Pãluxgnores (“nossa luz do saber”) foi descrito como conlang morfo-semântica hierárquica, representação estruturada de pensamento e conhecimento, com encapsulamento de ontologia, referência, conceito, modificação, sintaxe, tempo/aspecto e lógica. Objetivos: compressão semântica, redução de partículas externas, explicitação de relações e escalabilidade lexical. Analogias históricas: Ithkuil e TCP/IP. Inventário fonêmico, testes de ambiguidade e padronização ainda abertos.

## 2. Arquitetura histórica
`Pc + PV + raiz + [mod] + (i) + sc1 + SV + sc2`.
Pc: eixo ontológico; PV: pessoa/número/agência; raiz: núcleo conceitual; mod: especialização opcional; i: transição fonética; sc1: papel sintático/subordinação; SV: tempo/aspecto; sc2: modo discursivo.
**CONFLICT:** a descrição exclusiva de sc1/sc2 foi corrigida pelo autor; ambas têm o mesmo papel geral. A opcionalidade de mod e a eventual omissão de consoante permanecem por conciliar.

## 3. Fonologia
Eixos citados: P/B (existência/posse), K/G (transformação/estabilidade), F/V (emissão/recepção). Outra listagem: ParB / PK / GD / TF / VH / XL / RM / NS / Z. Não canonizadas. Inserção fonética i e separação de sc1/sc2 por SV buscam facilitar pronúncia sem alterar significado.

## 4. Tabelas históricas (não normativas)
- PV candidato A: a=eu, o=você, e=isto/ela, ai=nós.
- PV candidato B: a=eu, ã=nós, e=tu, ê=vocês, o=ele, ô=eles, i=neutro, u=indefinido.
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

Nenhuma tabela ou exemplo acima é automaticamente canônico.
