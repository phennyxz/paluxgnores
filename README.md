# Pãluxgnores — nossa luz do saber

Linguagem construída morfo-semântica voltada à representação estruturada de conceitos e relações. Busca combinar partículas gramaticais controladas com vocabulário conceitual aberto, incluindo raízes e modificadores greco-latinos e modernos consolidados.

## Estrutura vigente

A palavra possui sete campos obrigatórios: `pc + pv + raiz + mod + sc1 + sv + sc2`. A raiz fornece o conceito amplo e o modificador necessariamente o refina. Quando somente uma consoante do sufixo precisa ser expressiva, `sc1 = H` e `sc2` assume a função expressiva, preservando `sv`.

O prefixo CV utiliza os inventários gramaticais de 16 consoantes e 8 vogais; a tabela de referência pessoal de `pv` está definida na especificação. O léxico permanece aberto a fontes gregas, latinas e modernas consolidadas.

## Matriz gramatical inicial

As quatro tabelas estão documentadas: TPC e TSC possuem 16 atribuições cada; TPV e TSV possuem oito cada. A TSC é compartilhada pelas duas posições consonantais do sufixo. As 48 atribuições tabeladas não significam que a gramática e suas combinações estejam homologadas.

## Documentação
- [SPEC.md](SPEC.md): decisões normativas confirmadas e delimitação de lacunas.
- [TPC — tabela prefixal consonantal](tables/tpc.md): oito eixos complementares de relação referência–conceito, base de trabalho.
- [TPV — tabela prefixal vocálica](tables/tpv.md): oito referências definidas em N10.
- [TSC — tabela sufixal consonantal](tables/tsc.md): oito eixos binários compartilhados por sc1 e sc2, base de trabalho.
- [TSV — tabela sufixal vocálica](tables/tsv.md): seis tempos e duas referências especiais, base de trabalho.
- [Tabela inicial de raízes e modificadores indicados](lexicon/initial.md): repertório lexical aberto, com formas candidatas e referências de origem.
- [Referências geográficas e linguísticas](lexicon/references.md): nomes completos e abreviações portadas, candidatos de identificação.
- [Corpus experimental](corpus/README.md): carta 001 e procedimento de teste cego, sem gabarito publicado.
- [CHANGELOG.md](CHANGELOG.md): histórico de decisões.
- [REFERENCES.md](REFERENCES.md): referências históricas, rastreabilidade das decisões recuperadas, propostas e experimentos sem autoridade normativa automática.

A implementação futura deverá obedecer à especificação. Traduções experimentais não criam regras automaticamente. Propostas, conflitos e lacunas devem permanecer identificados até decisão explícita do autor.

Estado: especificação inicial de trabalho; ainda não existe gramática completa, parser ou homologação. Nenhuma licença é presumida.
