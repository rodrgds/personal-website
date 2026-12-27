import {
  escolha,
  pausa,
  s,
  q,
  row,
  eq,
  table,
  fig,
  txt,
  line,
  box,
  dot,
  arrow,
  at,
  path,
} from "./kit";

const bar = (x: number, y: number, w: number, label: string, color = "blue") =>
  box(x, y, w, 82, color) + txt(x + w / 2, y + 41, label, color, 42);

export default [
  s(
    "Quem pode transmitir?",
    [
      row("Três estações partilham um canal. Só A tem dados."),
      fig(
        310,
        "Repartição fixa comparada com ocupação a pedido",
        txt(10, 65, "Turnos fixos", "ink", 44, "start"),
        txt(10, 200, "A pedido", "ink", 44, "start"),
        ...["A", "B vazio", "C vazio", "A", "B vazio", "C vazio"].map((v, i) =>
          bar(350 + 210 * i, 24, 205, v, v === "A" ? "blue" : "muted"),
        ),
        at(
          1,
          ...Array.from({ length: 6 }, (_, i) =>
            bar(350 + 210 * i, 159, 205, "A"),
          ),
        ),
        arrow(350, 275, 1620, 275, "muted"),
      ),
      row("MAC · Medium Access Control · acesso ao meio", 1),
      row("Turnos por consulta ou passagem de testemunho", 2),
    ],
    [
      "Imagina que três computadores usam a mesma frequência de rádio. Chamamos estação a cada participante. Se falarem ao mesmo tempo, os sinais podem sobrepor-se e impedir a receção. É uma colisão. Podemos atribuir turnos fixos, no acesso por divisão no tempo, TDMA, ou uma faixa de frequências a cada estação, na divisão em frequência, FDMA. Lê a primeira linha da esquerda para a direita. Mesmo com uma fila cheia, A só aproveita um terço do canal.",
      "As regras de controlo de acesso ao meio, ou MAC, também podem deixar as estações competir pelo canal inteiro. Agora A consegue ocupar tudo enquanto estiver sozinha. Falta resolver o que acontece quando B acorda.",
      "Também podes organizar turnos. Em polling, um coordenador pergunta a cada estação se tem dados. Outra opção é fazer circular uma autorização, o testemunho. Mesmo sem dados, passar a vez gasta tempo.",
    ],
  ),
  q(
    "Quanto demora uma volta?",
    [
      row(
        "Anel de 16 estações a 100 Mbit/s. Passar o testemunho demora 5 µs e enviar uma trama demora 20 µs. Qual é o débito de A sozinha e com todas a enviar?",
      ),
      row(
        "A envia 2 000 bits por volta. O testemunho demora 16 × 5 = 80 µs.",
        1,
      ),
      table(
        [
          ["Quem envia", "Tempo por volta", "Débito de A"],
          ["Só A", "80 + 20 = 100 µs", "20 Mbit/s"],
          ["Todas", "80 + 16 × 20 = 400 µs", "5 Mbit/s"],
        ],
        [1, 1, 2],
      ),
      eq("Eficiência máxima = 20 / (5 + 20) = 80 %", 2),
      row(
        "Com 60 % de utilização · 80 µs / 0,4 = 200 µs → 10 Mbit/s para A",
        3,
      ),
    ],
    [
      "Agora as estações estão ligadas em anel. Sempre que recebe o testemunho, A envia uma trama e passa a vez à estação seguinte. Até voltar a transmitir, tem de esperar que o testemunho dê uma volta. O que muda quando as outras quinze também têm dados?",
      "Em vinte microssegundos a cem megabits por segundo, A envia dois mil bits. Mesmo sem mais ninguém a enviar, o testemunho demora oitenta microssegundos a circular. Soma os vinte da transmissão. São dois mil bits a cada cem microssegundos, ou vinte megabits por segundo.",
      "Com todas a enviar, a volta demora quatrocentos microssegundos. Divide os dois mil bits de A por esse tempo. Dá cinco megabits por segundo. Cada estação acrescenta vinte microssegundos de dados e cinco de passagem. A eficiência máxima mantém-se em oitenta por cento. Para garantir um vírgula seis megabits por segundo a cada uma, cabem oitenta a dividir por um vírgula seis, cinquenta estações.",
      "Volta às dezasseis estações. Se medires sessenta megabits por segundo de dados no anel, sobram quarenta por cento do tempo para passar o testemunho. Esses quarenta por cento são os oitenta microssegundos. A volta demora em média duzentos. A continua a enviar dois mil bits por volta, por isso consegue dez megabits por segundo.",
    ],
  ),
  s(
    "ALOHA puro",
    [
      row("Cada trama dura T. A começa no instante zero."),
      fig(
        440,
        "Inícios de B que chegam a sobrepor-se à trama de A",
        ...["−T", "0", "T", "2T"].map(
          (t, i) =>
            line(260 + i * 390, 64, 260 + i * 390, 360, "muted", 3, true) +
            txt(260 + i * 390, 32, t),
        ),
        bar(650, 77, 390, "A"),
        at(
          1,
          bar(310, 174, 390, "B antes", "red"),
          bar(990, 270, 390, "B depois", "red"),
        ),
        at(
          2,
          line(260, 380, 1040, 380, "orange", 8),
          dot(260, 380, 9, "orange"),
          dot(1040, 380, 9, "orange"),
          txt(650, 414, "janela de 2T", "orange", 38),
        ),
      ),
      row("B arranca assim que tem dados, sem escutar.", 1),
    ],
    [
      "No ALOHA puro, uma estação envia a trama assim que esta fica pronta. Vamos desprezar a propagação e supor que qualquer sobreposição estraga as duas tramas. Fixa a transmissão de A entre zero e T. Quanto tempo antes de A pode B começar e ainda causar problemas?",
      "Se B arrancar um bocadinho depois de menos T, a cauda da sua trama apanha o início de A. Também pode começar mesmo antes de A acabar. São duas possibilidades alternativas. B nem sequer pergunta se A já está a transmitir.",
      "Repara no que medi. São instantes possíveis de início de B, entre menos T e mais T, excluindo os extremos. A janela vulnerável dura duas vezes a trama. No modelo da cadeira, se não chegar a confirmação, o ACK, a estação espera um tempo aleatório antes de repetir.",
    ],
  ),
  q(
    "Quem transmite sem colisão?",
    [
      row("ALOHA segmentado · 4 ms por trama · sem repetições"),
      row("Tramas prontas em A, B e C a 1, 3 e 5 ms. Quem ganha?"),
      fig(
        342,
        "Tramas prontas e tentativas nas fronteiras dos intervalos",
        ...[0, 4, 8, 12].map(
          (t) =>
            txt(220 + t * 110, 34, t + " ms", "muted", 40) +
            line(220 + t * 110, 70, 220 + t * 110, 334, "muted", 3, true),
        ),
        ...["A", "B", "C"].map(
          (v, i) => dot(330 + 220 * i, 109, 10) + txt(366 + 220 * i, 109, v),
        ),
        at(1, bar(660, 151, 440, "A", "red"), bar(660, 246, 440, "B", "red")),
        at(2, bar(1100, 151, 440, "C", "green")),
      ),
      eq("Janela vulnerável = T = 4 ms", 2),
    ],
    [
      "O ALOHA segmentado, ou slotted ALOHA, sincroniza os relógios. Só podes começar numa fronteira entre intervalos, a que chamamos slots. Cada intervalo dura exatamente uma trama. Marca as primeiras tentativas destas três estações, sem contar ainda com retransmissões. Quantas tramas chegam inteiras?",
      "A estação A espera três milissegundos e B espera um. Chegam juntas à fronteira dos quatro. Como nenhuma delas escuta antes de enviar, ambas transmitem e perdem a trama.",
      "C só pode começar aos oito. O intervalo anterior já acabou, por isso C tem sucesso. Agora apenas as tentativas no mesmo intervalo concorrem entre si. Reduzimos a janela vulnerável para T, à custa da sincronização e de alguma espera mesmo com o canal livre.",
    ],
  ),
  q(
    "Quantas tramas chegam por segundo?",
    [
      row("ALOHA segmentado · 4 estações · slots de 2 ms"),
      row("Tentativas independentes com probabilidade p = 0,25."),
      fig(
        116,
        "Uma das quatro maneiras de ter exatamente uma tentativa",
        at(
          1,
          ...["A envia · p", "B · 1 − p", "C · 1 − p", "D · 1 − p"].map(
            (v, i) => bar(60 + 404 * i, 16, 355, v, i ? "muted" : "green"),
          ),
        ),
      ),
      eq("S = N × p × (1 − p)<sup>N−1</sup>", 2),
      eq("S = 4 × 0,25 × 0,75³ = 0,421875", 3),
      eq("500 × S ≈ 211 tramas/s", 3),
    ],
    [
      "Cada estação decide de forma independente, incluindo nas retransmissões. Quatro vezes um quarto dá uma tentativa por intervalo, em média. Será que todos os intervalos entregam uma trama? Tenta calcular quantas chegam inteiras num segundo.",
      "Só há sucesso quando exatamente uma estação tenta. Começa por A. A tenta com probabilidade p. Cada uma das outras fica calada com probabilidade um menos p. Como são independentes, multiplicamos um fator de tentativa por três fatores de silêncio.",
      "Também pode ganhar B, C ou D. Somamos os casos porque se excluem mutuamente. Para N estações há N vencedores possíveis, cada um com N menos um silêncios. Chamamos S à fração média de intervalos com sucesso.",
      "Substitui N por quatro e p por um quarto. Só cerca de quarenta e dois por cento dos intervalos são úteis. Num segundo cabem mil a dividir por dois, ou quinhentos intervalos. Multiplica pelo rendimento e arredonda no fim.",
    ],
  ),
  s(
    "Um intervalo sem concorrência",
    [
      row(
        "Muitas estações tentam transmitir ao acaso. Em média, há G outras tentativas por intervalo T.",
      ),
      fig(
        282,
        "Um intervalo sem outras tentativas e dois intervalos consecutivos vazios.",
        txt(270, 67, "1 intervalo"),
        txt(270, 203, "2 intervalos"),
        box(534, 15, 412, 104, "blue"),
        txt(740, 67, "livre", "blue"),
        at(
          1,
          box(534, 151, 412, 104, "blue"),
          box(946, 151, 412, 104, "blue"),
          txt(740, 203, "livre", "blue"),
          txt(1152, 203, "livre", "blue"),
        ),
      ),
      row("Modelo de Poisson · P(0 em T) = exp(−G)", 0),
      eq("P(0 em 2T) = exp(−G)² = exp(−2G)", 1),
      row("G = 1   →   36,8 % num intervalo e 13,5 % em dois.", 2),
    ],
    [
      "Ao tentar transmitir, quero saber se mais alguém vai tentar no intervalo perigoso. No modelo de Poisson usamos um resultado para a probabilidade de zero outras tentativas. Lê exp de menos G como e elevado a menos G. Este e é um número, cerca de dois vírgula sete um oito, que encontras na calculadora na tecla e elevado a x. Já não representa uma taxa de erro.",
      "Para ter silêncio durante dois intervalos seguidos preciso de silêncio no primeiro e no segundo. No modelo de Poisson, as contagens em intervalos separados são independentes. Multiplico. Ao multiplicar potências da mesma base somo os expoentes.",
      "Com uma tentativa por intervalo em média, a tecla da exponencial dá cerca de zero vírgula três seis oito para menos um. Para menos dois dá zero vírgula um três cinco. Isto mede silêncio entre os outros emissores. A seguir vamos contar quantas transmissões nossas aproveitam esse silêncio.",
    ],
  ),
  s(
    "Quando tentar mais piora tudo",
    [
      row("G é a média de tentativas por T, incluindo repetições."),
      fig(
        404,
        "Rendimento em função da carga no modelo de Poisson",
        arrow(124, 345, 1160, 345),
        arrow(124, 345, 124, 32),
        txt(68, 35, "S"),
        ...[0, 1, 2, 3, 4].map((g) =>
          txt(124 + 240 * g, 377, String(g), "muted", 36),
        ),
        txt(1210, 345, "G"),
        ...[1, 2].map((k, i) => {
          const color = i ? "orange" : "blue";
          const x = 124 + 240 / k,
            y = 345 - 740 / (k * Math.E);
          return at(
            i + 1,
            path(
              Array.from({ length: 101 }, (_, j) => {
                const g = j / 25;
                return (
                  (j ? "L" : "M") +
                  (124 + 240 * g) +
                  " " +
                  (345 - 740 * g * Math.exp(-k * g))
                );
              }).join(" "),
              color,
              7,
            ),
            dot(x, y, 11, color),
            txt(x + 34, y - 35, i ? "18,4 %" : "36,8 %", color, 39, "start"),
            txt(
              1195,
              85 + i * 102,
              i ? "Puro · G exp(−2G)" : "Slots · G exp(−G)",
              color,
              43,
              "start",
            ),
          );
        }),
      ),
      row("Picos em G = 1 com slots e G = 0,5 no puro.", 2),
    ],
    [
      "Multiplica as tentativas por segundo pela duração T em segundos. Por exemplo, quinhentas tentativas por segundo vezes dois milissegundos dão G igual a um. Com muitas estações pouco ativas usamos o modelo de Poisson. A probabilidade de zero outras tentativas durante T é exp de menos G, a exponencial de base e.",
      "Com intervalos alinhados, multiplica G pela probabilidade de a tentativa ficar sozinha. O rendimento sobe até G igual a um, depois desce. O pico é um sobre e. É uma aproximação para muitas estações, daí a diferença face às quatro do exercício.",
      "Chama k ao número de durações de trama na janela vulnerável. Com slots vale um, no puro vale dois. Compara as fórmulas. Se no puro usares metade do G da versão com slots, o expoente fica igual e o fator da frente cai para metade. Toda a curva encolhe para metade nos dois eixos. O pico passa para G igual a meio e vale metade de um sobre e.",
    ],
  ),
  s(
    "Escutar antes de emitir",
    [
      row("CSMA · Carrier Sense Multiple Access"),
      fig(
        410,
        "Propagação do primeiro bit pelo cabo em três instantes",
        ...["0 µs", "3 µs", "5 µs"].map(
          (v, i) =>
            txt(120, 62 + 135 * i, v) +
            line(375, 62 + 135 * i, 1480, 62 + 135 * i, "muted") +
            dot(375, 62 + 135 * i, 15) +
            txt(315, 62 + 135 * i, "A") +
            dot(1480, 62 + 135 * i, 15, "orange") +
            txt(1545, 62 + 135 * i, "B"),
        ),
        at(
          1,
          arrow(375, 197, 1038, 197, "blue", 10),
          txt(1270, 147, "B ouve silêncio", "orange", 39),
        ),
        at(
          2,
          arrow(375, 332, 1478, 332, "blue", 10),
          arrow(1480, 365, 1038, 365, "orange", 10),
        ),
      ),
      row("O sinal demora 5 µs a atravessar o cabo.", 1),
    ],
    [
      "Se consegues ouvir o canal, podes evitar algumas colisões. É a ideia do acesso múltiplo com deteção de portadora, CSMA. Ouvir a portadora significa perceber que há sinal no meio, mesmo sem descodificar os dados. No instante zero A encontra silêncio e começa a transmitir.",
      "Três microssegundos depois, o primeiro bit percorreu apenas três quintos do caminho. B tem agora uma trama pronta. Que decisão toma se só tiver a informação que consegue medir na sua ponta do cabo?",
      "Também encontra silêncio e começa a transmitir. Quando o primeiro bit de A chega a B, o sinal de B já viaja em sentido contrário. Para que a escuta ajude, a propagação deve ser muito mais curta do que a transmissão da trama. No CSMA simples dos exercícios, tal como no ALOHA, é a falta de ACK que leva a repetir.",
    ],
  ),
  s(
    "Persistir ou voltar mais tarde?",
    [
      row("O canal está ocupado. Duas estações aguardam."),
      table(
        [
          ["CSMA", "Enquanto ocupado", "Quando livre"],
          ["1-persistente", "Escuta sempre", "Envia logo"],
          ["Não persistente", "Espera ao acaso", "Envia se livre ao voltar"],
          ["p-persistente", "Escuta inicialmente", "Tenta com probabilidade p"],
        ],
        [0, 1, 2, 3],
      ),
      row("Na última variante, cada adiamento dura um slot de ida e volta.", 3),
    ],
    [
      "Já sabemos que devemos escutar. A persistência diz o que fazes depois de encontrares o canal ocupado. Imagina duas estações com dados em fila, ambas a ouvir o fim da mesma transmissão.",
      "Na versão um-persistente, mantêm-se à escuta. Assim que o canal fica livre, arrancam as duas. Aproveitam depressa uma oportunidade, mas podem desperdiçá-la juntas.",
      "Na versão não persistente, cada uma sorteia uma espera e só depois volta a escutar. É mais fácil desencontrarem-se. Em contrapartida, o canal pode ficar vazio enquanto ambas esperam.",
      "Na versão p-persistente, cada estação lança uma moeda quando o canal fica livre. Com probabilidade p envia. Caso contrário, adia um intervalo, aqui igual ao tempo de ida e volta do sinal. Se continuar livre, volta a lançar a moeda.",
    ],
  ),
  q(
    "Quem ganha a primeira tentativa?",
    [
      row("CSMA p-persistente · duas estações à espera"),
      row("Canal livre. Com p = 0,4, qual a probabilidade de só uma enviar?"),
      table(
        [
          ["Resultado", "Probabilidade"],
          ["Ambas adiam", "0,6 × 0,6 = 0,36"],
          ["Ambas enviam", "0,4 × 0,4 = 0,16"],
          ["Uma envia", "2 × 0,4 × 0,6 = 0,48"],
        ],
        [0, 1, 1, 2],
      ),
      row("Ocupado após adiar → espera aleatória", 3),
    ],
    [
      "Supõe que as decisões são independentes. Qual é a probabilidade de alguém ganhar logo na primeira oportunidade? Distingue um intervalo sem colisão de um intervalo em que alguém conseguiu transmitir.",
      "A probabilidade de ambas adiarem é zero vírgula seis ao quadrado. A de ambas tentarem é zero vírgula quatro ao quadrado. Nos dois casos perdemos a oportunidade de entregar uma trama.",
      "Sobra quarenta e oito por cento. Podes confirmar somando os dois casos favoráveis, A envia e B adia, ou o contrário. As três linhas somam um.",
      "Na variante da cadeira, se quem adiou encontrar o canal ocupado no intervalo seguinte, faz uma espera aleatória, como após uma colisão. Distingue isto da escuta inicial, em que fica à espera que o canal se liberte.",
    ],
  ),
  escolha(
    "O que vê a estação A?",
    "ALOHA segmentado. A já decidiu transmitir. Em cada slot, B e C tentam enviar, de forma independente, com probabilidades 0,2 e 0,4. Só há estas três estações. Qual é a probabilidade de sucesso de A?",
    ["40 %", "48 %", "56 %", "92 %"],
    "B",
    "Para A ter sucesso, B e C têm de ficar em silêncio.",
    [
      "Regressa ao ALOHA. Estamos a acompanhar uma estação concreta. Sabemos que A vai transmitir neste slot. Imagina cem situações destas. Em quantas esperas que a trama de A passe? Faz a tua escolha antes de avançarmos.",
      "B fica em silêncio com probabilidade zero vírgula oito e C com zero vírgula seis. Precisamos dos dois silêncios em simultâneo. Como as decisões são independentes, podemos multiplicar.",
      "O produto dá quarenta e oito por cento. Se subtraíres vinte e quarenta a cem, descontas duas vezes os casos em que ambos tentam. E noventa e dois por cento seria a probabilidade de B e C não transmitirem os dois juntos. Basta um deles para estragar a trama de A.",
    ],
  ),
  s(
    "Detetar a colisão a tempo",
    [
      row("CSMA/CD · Collision Detection · o tempo desce"),
      fig(
        438,
        "B começa imediatamente antes de o sinal de A chegar. A só se apercebe perto de duas propagações.",
        txt(395, 30, "A"),
        txt(1255, 30, "B"),
        line(395, 64, 395, 428, "muted"),
        line(1255, 64, 1255, 428, "muted"),
        txt(345, 81, "0", "ink", 42, "end"),
        arrow(395, 81, 1255, 246, "blue", 7),
        txt(1320, 253, "τ", "blue", 44, "start"),
        at(
          1,
          arrow(1255, 229, 395, 394, "orange", 7),
          txt(1320, 183, "quase τ", "orange", 42, "start"),
          dot(1255, 229, 11, "orange"),
        ),
        at(
          2,
          dot(395, 394, 13, "red"),
          txt(342, 394, "quase 2τ", "red", 44, "end"),
          txt(830, 393, "A interrompe", "red"),
        ),
      ),
      eq("Duração da trama · T &gt; 2τ", 2),
    ],
    [
      "Voltamos ao CSMA. Com deteção de colisões, CD, a estação continua a escutar enquanto transmite. Se detetar uma colisão, interrompe a trama e sinaliza a colisão. Lê o desenho de cima para baixo. A letra grega tau representa o maior tempo de propagação num sentido. É quanto demora o primeiro bit a ir de A até B.",
      "Escolhe o pior instante possível para B começar. Mesmo antes de esse bit chegar, B ainda ouve silêncio. O sinal de B acaba de sair quando B percebe a colisão. Quanto tempo até A se aperceber?",
      "Quase mais um tau. A tem de continuar a transmitir perto de dois tau depois de começar. Se já tivesse terminado, podia tomar a ausência de colisão por sucesso. É assim que a Ethernet clássica, uma rede por cabo partilhado, dispensa o ACK sem garantir a entrega. Usaremos a desigualdade estrita da cadeira.",
    ],
  ),
  q(
    "Qual é o tamanho mínimo?",
    [
      row("CSMA/CD · cabo de 1,2 km · sinal a 2 × 10⁸ m/s"),
      row("10 Mbit/s. Quantos bytes inteiros garantem T &gt; 2τ?"),
      eq("τ = 1 200 / (2 × 10⁸) s = 6 µs", 1),
      eq("2τ = 12 µs → 10⁷ × 12 × 10⁻⁶ = 120 bit", 2),
      eq("L &gt; 120 bit → 16 bytes", 3),
      row("E se o débito passar para 100 Mbit/s?", 3),
    ],
    [
      "Estamos a dimensionar uma rede teórica com deteção de colisões. Queremos a trama mais curta, em bytes inteiros, que satisfaça a condição estrita. Antes de calcular, decide qual das duas velocidades te diz quanto tempo o sinal demora a chegar à outra ponta.",
      "É a velocidade em metros por segundo. Convertemos um vírgula dois quilómetros em mil e duzentos metros. Dividindo, obtemos seis microssegundos num sentido.",
      "A ida e volta ocupa doze microssegundos. Multiplica pelo débito em bits por segundo. Nesse tempo o emissor põe cento e vinte bits no cabo. A letra L representa o comprimento da trama em bits.",
      "Quinze bytes dão exatamente cento e vinte bits. Para ultrapassar esse valor precisamos de dezasseis. Com dez vezes o débito, o limite passa para mil e duzentos bits, portanto cento e cinquenta e um bytes. São limites deste modelo, antes de aplicar os mínimos de uma norma.",
    ],
  ),
  q(
    "Quanto cabo cabe numa trama?",
    [
      row("512 bit a 10 Mbit/s · sinal a 2 × 10⁸ m/s"),
      row("Repetidores · 3,6 µs por sentido. Com T &gt; 2τ, cabem 4,4 km?"),
      eq("512 / 10⁷ s = 51,2 µs", 1),
      eq("τ &lt; 25,6 µs → propagação &lt; 22 µs", 2),
      eq("d &lt; 22 × 10⁻⁶ × 2 × 10⁸ = 4 400 m", 3),
      row("A 4,4 km já não há margem.", 3),
    ],
    [
      "Vamos inverter a pergunta. Queres saber se podes separar duas estações por quatro vírgula quatro quilómetros de cabo. Pelo caminho, os repetidores, equipamentos que regeneram o sinal, introduzem atraso adicional. Usa a mesma condição estrita e ignora os restantes atrasos.",
      "Primeiro calcula o tempo de emissão da trama. São quinhentos e doze bits, já em bits, portanto não multipliques por oito. A dez milhões de bits por segundo obtemos cinquenta e um vírgula dois microssegundos.",
      "Metade desse tempo é o limite num sentido. Desconta os três vírgula seis microssegundos dos repetidores uma vez, porque já dividiste por dois. Sobram menos de vinte e dois microssegundos para a propagação no cabo.",
      "Multiplica o tempo em segundos pela velocidade. A distância d tem de ficar abaixo dos quatro mil e quatrocentos metros. Este cálculo dá um limite físico idealizado. Uma instalação real ainda tem de cumprir as regras da tecnologia usada.",
    ],
  ),
  q(
    "Até quando há risco de colisão?",
    [
      row("CSMA/CD · τ = 8 µs · trama de 80 µs"),
      fig(
        182,
        "Os primeiros 16 microssegundos são vulneráveis",
        at(
          1,
          bar(90, 18, 300, "risco", "orange"),
          bar(390, 18, 1200, "sem novas colisões", "green"),
          txt(90, 143, "0"),
          txt(390, 143, "16 µs"),
          txt(1590, 143, "80 µs"),
        ),
      ),
      row("Com muitas estações, usa a aproximação seguinte.", 2),
      eq("a = τ / T = 8 / 80 = 0,1", 2),
      eq("S ≈ 1 / (1 + 5,44 × a) ≈ 64,8 %", 3),
    ],
    [
      "Uma trama demora oitenta microssegundos a sair e o pior trajeto num sentido demora oito. Durante quanto tempo, do ponto de vista do emissor, ainda pode surgir uma colisão? Depois tenta prever se tramas mais compridas melhoram o aproveitamento do canal.",
      "São dezasseis microssegundos. Ao fim de oito, todos já ouvem a emissão, mas um sinal concorrente ainda pode estar a caminho. Passada a ida e volta, o resto da trama fica protegido pela escuta.",
      "Para estimar o rendimento em contenção com muitas estações, a cadeira usa a razão a entre a propagação num sentido e a transmissão de uma trama, T. Aqui dá um décimo.",
      "Aplicando a aproximação, obtemos cerca de sessenta e cinco por cento. Os oitenta por cento a verde medem outra coisa. O rendimento também conta o tempo perdido a disputar o canal. Alongar a trama reduz a razão a, mas faz os outros esperar mais.",
    ],
  ),
  q(
    "Colidiram três vezes. E agora?",
    [
      row(
        "CSMA/CD · Dois emissores sorteiam de 0 a 2ⁿ − 1 slots após a colisão n, para n de 1 a 10. Cada slot dura 51,2 µs.",
      ),
      row("Qual é a espera máxima sorteada? E o risco de empate?"),
      table(
        [
          ["Colisão seguida", "Slots possíveis", "Empate"],
          ["1.ª", "0 ou 1", "1/2"],
          ["2.ª", "0 a 3", "1/4"],
          ["3.ª", "0 a 7", "1/8"],
        ],
        [0, 1, 1, 2],
      ),
      eq("7 × 51,2 µs = 358,4 µs", 2),
    ],
    [
      "Se os dois emissores interrompessem a trama e recomeçassem logo juntos, podiam passar a vida a colidir. A espera aleatória antes de voltar a tentar chama-se backoff. Na Ethernet partilhada usamos backoff exponencial binário. O intervalo de contagem, ou slot, cobre a ida e volta máxima.",
      "Após a primeira colisão cada emissor escolhe ao acaso zero ou um intervalo, com igual probabilidade. Após a segunda há quatro escolhas. A cada uma destas colisões duplica o número de escolhas. Sortear zero é permitido, mas continua a ser preciso escutar.",
      "À terceira temos dois elevado a três possibilidades. A maior é sete, logo a espera sorteada pode chegar a trezentos e cinquenta e oito vírgula quatro microssegundos. Fixado o sorteio de A, só um dos oito valores de B empata. Na Ethernet clássica a janela deixa de crescer após dez colisões.",
    ],
  ),
  s(
    "E no rádio?",
    [
      row("CSMA/CA · Collision Avoidance · evitar colisões"),
      fig(
        271,
        "Uma confirmação curta tem prioridade sobre uma nova disputa",
        bar(52, 30, 460, "dados de A"),
        bar(512, 30, 165, "SIFS", "orange"),
        bar(677, 30, 215, "ACK", "green"),
        at(
          1,
          bar(892, 30, 340, "DIFS", "orange"),
          bar(1232, 30, 396, "disputa", "muted"),
        ),
        txt(280, 172, "A transmite"),
        txt(784, 172, "resposta", "green"),
        at(
          1,
          txt(1270, 172, "outros aguardam"),
          arrow(52, 241, 1628, 241, "muted"),
        ),
      ),
      row("SIFS · intervalo curto antes da resposta"),
      row("DIFS · intervalo de acesso distribuído", 1),
      eq("SIFS &lt; DIFS", 1),
    ],
    [
      "Em rádio, o teu sinal pode abafar o dos outros e o recetor pode ouvir interferências que tu não ouves. O Wi-Fi tenta prevenir colisões. Daí a sigla CA, de Collision Avoidance. No acesso básico, quem recebe bem uma trama individual responde com uma confirmação, ACK. Antes de responder espera um intervalo curto, SIFS, de Short Interframe Space.",
      "Quem quer iniciar uma nova disputa precisa de ouvir silêncio durante mais tempo, o DIFS, de Distributed Interframe Space. Assim a resposta começa antes de os outros poderem avançar. Se faltar a confirmação até ao limite de espera, o emissor volta a disputar o canal. Tanto os dados como a própria confirmação podem ter-se perdido.",
    ],
  ),
  s(
    "O contador para e retoma",
    [
      row("Meio ocupado. A sorteou 2 slots e B sorteou 5."),
      fig(
        440,
        "Contagem de duas estações, pausa para dados e confirmação e retoma depois de DIFS",
        txt(85, 71, "A"),
        txt(85, 183, "B"),
        txt(85, 295, "Meio", "ink", 40),
        ...[30, 142].map(
          (y) =>
            bar(175, y, 205, "DIFS", "muted") +
            bar(380, y, 92, y === 30 ? "2" : "5") +
            bar(472, y, 92, y === 30 ? "1" : "4"),
        ),
        at(
          1,
          bar(564, 254, 331, "dados A"),
          bar(895, 254, 140, "SIFS", "orange"),
          bar(1035, 254, 145, "ACK", "green"),
          bar(564, 142, 616, "parado em 3", "orange"),
          txt(696, 71, "0 · envia", "blue"),
        ),
        at(
          2,
          bar(1180, 142, 195, "DIFS", "muted"),
          ...[3, 2, 1].map((n, i) =>
            bar(1375 + 92 * i, 142, 92, String(n), "green"),
          ),
          txt(1510, 294, "B envia a seguir", "green", 38),
        ),
        arrow(175, 396, 1655, 396, "muted"),
      ),
      row("Cada quadrado numerado corresponde a um slot livre.", 1),
    ],
    [
      "Segue os contadores. Quando o canal se liberta, as duas estações esperam um DIFS completo. Só depois começam a descontar um por cada intervalo livre. O número em cada quadrado é o valor à entrada desse intervalo. Estes slots de rádio têm duração própria. Não uses aqui os cinquenta e um vírgula dois microssegundos da Ethernet.",
      "O contador de A chega a zero depois de dois intervalos e A transmite. B gastou os mesmos dois, por isso guarda três. O contador fica parado durante os dados, a pausa curta e a confirmação. O silêncio curto não chega para retomar.",
      "Depois da confirmação, B espera um DIFS inteiro e continua do três, sem novo sorteio. Se ninguém interferir, transmite ao fim desses três intervalos. Mesmo quem acabou de ganhar faz backoff entre tramas consecutivas para dar oportunidade aos restantes.",
    ],
  ),
  q(
    "A que horas transmite B?",
    [
      row("O meio fica livre aos 0 µs. A sorteou 1 e B sorteou 4."),
      row("Slot 9 µs · DIFS 34 µs · SIFS 16 µs"),
      row("Dados de A 120 µs · ACK 28 µs · propagação desprezável"),
      eq("A começa aos 34 + 9 = 43 µs", 1),
      eq("Fim do ACK · 43 + 120 + 16 + 28 = 207 µs", 2),
      eq("B começa aos 207 + 34 + 3 × 9 = 268 µs", 3),
    ],
    [
      "Reconstrói a cronologia desde o fim de uma transmissão anterior. Assume que só estas duas estações disputam o meio, a transmissão de A tem sucesso e A fica sem dados. Em que instante começa B? Experimenta apontar à parte o contador que B guarda.",
      "O contador de A chega a zero depois de trinta e quatro microssegundos de silêncio e um intervalo de nove. São quarenta e três microssegundos. B também contou esse intervalo, ficando com três.",
      "Os dados de A terminam aos cento e sessenta e três. Soma o intervalo curto e os vinte e oito da confirmação. O meio volta a ficar livre aos duzentos e sete.",
      "Agora acrescenta um DIFS novo e os três intervalos que sobraram. Se obtiveste duzentos e setenta e sete, voltaste a contar o primeiro intervalo de B.",
    ],
  ),
  s(
    "Duas estações escondidas",
    [
      fig(
        285,
        "A e B alcançam o ponto de acesso, mas não se ouvem entre si",
        ...["A", "Ponto de acesso", "B"].map(
          (label, i) =>
            dot(200 + i * 640, 157, 20) + txt(200 + i * 640, 228, label),
        ),
        arrow(242, 157, 795, 157, "blue", 8),
        arrow(1438, 157, 885, 157, "orange", 8),
        line(200, 68, 665, 68, "muted", 4, true),
        line(1015, 68, 1480, 68, "muted", 4, true),
        txt(840, 68, "sem escuta", "red"),
      ),
      fig(
        198,
        "Pedido de envio, autorização, dados e confirmação separados por SIFS",
        at(
          1,
          bar(35, 8, 208, "RTS"),
          bar(243, 8, 145, "SIFS", "muted"),
          bar(388, 8, 206, "CTS", "green"),
          txt(314, 146, "A pede, o ponto autoriza", "ink", 40),
        ),
        at(
          2,
          bar(594, 8, 145, "SIFS", "muted"),
          bar(739, 8, 548, "dados de A"),
          bar(1287, 8, 145, "SIFS", "muted"),
          bar(1432, 8, 206, "ACK", "green"),
          txt(1130, 146, "B respeita a reserva", "orange", 40),
        ),
      ),
      row("B pode ouvir a autorização mesmo sem ouvir A.", 2),
    ],
    [
      "Dois portáteis estão em lados opostos de uma parede. Ambos alcançam o ponto de acesso, que os liga à rede, mas não se ouvem entre si. São estações escondidas uma da outra. B pode medir silêncio durante toda a transmissão de A e estragá-la no recetor.",
      "Uma opção é reservar tempo antes dos dados. Depois de disputar o canal, A envia um pedido curto, RTS, de Request to Send. O ponto de acesso responde após um SIFS com uma autorização, CTS, de Clear to Send, dirigida a A.",
      "B ouve essa autorização e lê quanto tempo deve esperar. Assim protege os dados e a confirmação, mesmo sem detetar os dados pelo rádio. Os pedidos ainda podem colidir entre si. A vantagem é perder um pedido curto em vez de uma trama longa.",
    ],
  ),
  q(
    "Quanto custa reservar o meio?",
    [
      row("RTS 44 µs · CTS 36 µs · SIFS 16 µs"),
      row("Dados 900 µs · ACK 28 µs. Começa após a disputa."),
      eq("Sem reserva · 900 + 16 + 28 = 944 µs", 1),
      eq("Extra · 44 + 36 + 2 × 16 = 112 µs", 2),
      eq("Total com reserva = 1 056 µs", 2),
      row("No fim do CTS, B ainda espera 960 µs.", 3),
    ],
    [
      "Calcula o custo de uma transmissão bem sucedida com e sem reserva. Despreza a propagação. Depois coloca-te no lugar da estação escondida B. Se acabou de receber a autorização dirigida a A, quanto tempo resta até ao fim da troca?",
      "Sem reserva temos os dados, um intervalo curto e a confirmação. Não somamos DIFS nem backoff porque o relógio começou depois da disputa. Dá novecentos e quarenta e quatro microssegundos.",
      "Com reserva juntamos o pedido, a autorização e dois intervalos curtos adicionais. O terceiro intervalo curto já estava na conta anterior. Gastamos mais cento e doze microssegundos, mesmo quando não há colisões.",
      "Depois da autorização ainda faltam um SIFS, os dados, outro SIFS e a confirmação. Dá novecentos e sessenta microssegundos. Para tramas pequenas e poucas colisões o custo fixo da reserva pode pesar mais do que a poupança.",
    ],
  ),
  pausa(
    "Quanto resta no contador?",
    [
      row(
        "Wi-Fi · DIFS = 30 µs · slot de 10 µs. Aos 0 µs o meio fica livre.<br>Faltam 6 slots a B. Os períodos ocupados incluem os ACK.",
      ),
      fig(
        173,
        "O meio está ocupado de 50 a 150 e de 190 a 270 microssegundos.",
        line(60, 83, 270, 83, "muted", 4),
        line(690, 83, 858, 83, "muted", 4),
        line(1194, 83, 1620, 83, "muted", 4),
        box(270, 43, 420, 80, "blue"),
        box(858, 43, 336, 80, "blue"),
        txt(480, 83, "ocupado"),
        txt(1026, 83, "ocupado"),
        ...[0, 50, 150, 190, 270].map((n) =>
          txt(60 + 4.2 * n, 145, String(n), "ink", 38),
        ),
        txt(1540, 145, "µs", "muted", 38),
      ),
      row("Em que instante começa B a transmitir, sem mais concorrência?"),
      row("Até 50 µs desconta 2 slots. Entre 150 e 190 µs desconta 1.", 1),
      eq("B começa aos 270 + 30 + 3 × 10 = 330 µs", 2),
    ],
    [
      "Os retângulos já incluem a troca completa, até ao fim da confirmação. B ouve as duas transmissões. Assinala no papel os intervalos em que o contador realmente anda. Só depois escreve o instante de envio.",
      "De zero a cinquenta, trinta microssegundos vão para DIFS. Restam dois slots. O contador fica em quatro. Ao fim da primeira transmissão voltamos a esperar DIFS. Sobram dez microssegundos até aos cento e noventa. Desconta-se só mais um.",
      "A última ocupação acaba aos duzentos e setenta. Espero trinta e conto os três slots que ficaram por gastar. Começo aos trezentos e trinta. Reiniciei o intervalo DIFS sempre que o meio voltou a ficar livre, mas mantive o valor do contador.",
    ],
  ),
];
