import {
  opcoes,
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

const bits = "10001101";
const grid = (bottom: number) =>
  Array.from(bits, (b, i) => {
    const x = 340 + 160 * i;
    return line(x, 85, x, bottom, "muted", 2, true) + txt(x + 80, 42, b);
  }).join("") + line(1620, 85, 1620, bottom, "muted", 2, true);

function trace(levels: string, y: number) {
  const dx = 1280 / levels.length;
  return path(
    "M 275 " +
      (y + 48) +
      " H 340 " +
      Array.from(
        levels,
        (v, i) =>
          "V " + (y + (v === "1" ? -48 : 48)) + " H " + (340 + dx * (i + 1)),
      ).join(" "),
    "blue",
    7,
  );
}

function wave(
  x: number,
  y: number,
  width: number,
  cycles: number,
  height: number,
  color = "blue",
) {
  return path(
    Array.from(
      { length: 121 },
      (_, i) =>
        (i ? "L" : "M") +
        (x + (i * width) / 120) +
        " " +
        (y - height * Math.sin((i * Math.PI * cycles) / 60)).toFixed(1),
    ).join(" "),
    color,
    6,
  );
}

export default [
  s(
    "O fio não vê zeros",
    [
      fig(
        494,
        "Um impulso deformado pelo canal fica abaixo do limiar na terceira leitura.",
        txt(40, 90, "Envio", "ink", 46, "start"),
        path(
          "M 410 140 V 40 H 710 V 140 H 1010 V 40 H 1310 V 140 H 1610",
          "blue",
          8,
        ),
        ...["1", "0", "1", "0"].map((b, i) => txt(560 + 300 * i, 90, b)),
        at(
          1,
          txt(40, 318, "Receção", "ink", 46, "start"),
          line(410, 320, 1610, 320, "muted", 3, true),
          path(
            "M 410 390 Q 475 238 560 240 T 710 299 Q 795 410 860 396 T 1010 366 Q 1100 275 1160 344 T 1310 350 Q 1400 408 1460 403 T 1610 382",
            "blue",
            7,
          ),
          txt(40, 385, "limiar a tracejado", "muted", 36, "start"),
        ),
        at(
          2,
          ...[240, 396, 344, 403].map(
            (y, i) =>
              dot(560 + 300 * i, y, 13, i === 2 ? "red" : "green") +
              txt(
                560 + 300 * i,
                465,
                y < 320 ? "1" : "0",
                i === 2 ? "red" : "green",
              ),
          ),
        ),
      ),
      row("O recetor mede o sinal e decide um bit.", 2),
    ],
    [
      "Se cortasses um cabo de cobre a meio e ligasses um aparelho de medida, o que vias? Uma tensão a variar com o tempo. Para enviar um, combinámos manter uma tensão alta durante um intervalo. Para zero, uma tensão baixa. Lê o desenho de esquerda para a direita.",
      "No destino, alinhei o desenho descontando o tempo de viagem. Os cantos arredondaram, o sinal perdeu força e somou-se uma perturbação, o ruído. O recetor usa uma fronteira, o limiar. Acima decide um, abaixo decide zero.",
      "Cada ponto é uma amostra, uma medição num instante escolhido. A terceira caiu abaixo do limiar. Enviámos um e saiu zero. É este o serviço que a camada física dá à próxima camada. Transporta bits e pode enganar-se.",
    ],
  ),
  s(
    "O que passa no canal?",
    [
      fig(
        420,
        "Uma onda completa em meio milissegundo e dois intervalos de frequências permitidas.",
        wave(100, 95, 1480, 4, 66),
        line(100, 190, 470, 190),
        line(100, 175, 100, 205),
        line(470, 175, 470, 205),
        txt(285, 239, "0,5 ms"),
        at(
          1,
          txt(30, 339, "Passa-baixo", "ink", 42, "start"),
          box(330, 310, 350, 55),
          txt(330, 395, "0"),
          txt(680, 395, "3 kHz"),
          txt(790, 339, "Passa-banda", "ink", 42, "start"),
          box(1130, 310, 430, 55, "green"),
          txt(1130, 395, "8 kHz"),
          txt(1560, 395, "11 kHz"),
        ),
      ),
      eq("f = 1 / T = 1 / 0,0005 s = 2 000 Hz"),
      row("Largura de banda B = extremo alto − extremo baixo", 1),
    ],
    [
      "Segue a onda até voltar à mesma altura a subir. O tempo de uma volta é o período T. Meio milissegundo dá duas voltas por milissegundo, duas mil por segundo. Isto é a frequência f, em hertz, abreviado Hz. Um quilohertz vale mil hertz.",
      "Podemos descrever um sinal como a soma de ondas de várias frequências. A transformada de Fourier dá-nos essa descrição, o espectro. Um canal deixa passar certas frequências. À esquerda começam em zero. À direita vão de oito a onze. A largura de banda B vale três quilohertz nos dois casos.",
    ],
  ),
  q(
    "A largura de banda que sobra",
    [
      row(
        "Um sinal ocupa de 0 a 2 kHz. O canal ideal deixa passar de 0 a 3 kHz. Sem ruído, qual é a largura de banda à saída?",
      ),
      fig(
        337,
        "Na mesma escala de frequência, compara o que foi emitido com o que o canal permite e com o que chega.",
        ...["Sinal", "Canal", "Receção"].map((n, i) =>
          txt(340, 48 + 93 * i, n, i === 2 ? "green" : "ink", 45, "end"),
        ),
        ...[0, 1, 2, 3].map(
          (i) =>
            line(433 + 342 * i, 9, 433 + 342 * i, 278, "muted", 2, true) +
            txt(433 + 342 * i, 306, i + " kHz", "muted", 39),
        ),
        box(433, 18, 684, 60),
        box(433, 111, 1026, 60, "muted"),
        at(1, box(433, 204, 684, 60, "green")),
      ),
      eq("Passam os 2 kHz do sinal.", 1),
      row("Com um corte a 1 kHz, perderíamos a parte acima de 1 kHz.", 2),
    ],
    [
      "Um canal com mais largura de banda aumenta automaticamente a largura de banda do sinal? Vou chamar B com índice s à largura do sinal e B com índice c à do canal. Ambos começam em zero. O canal passa sem alterar tudo o que estiver dentro da faixa e elimina o resto. Compara os dois comprimentos.",
      "O sinal cabe todo. O facto de o canal admitir frequências até três quilohertz não cria frequências novas entre dois e três. À saída continuam a ser dois quilohertz. Numa pergunta em que B s é inferior a B c, é esta a razão para escolher B s.",
      "Agora desliza mentalmente o corte até um quilohertz. Perco as frequências entre um e dois. Se estiver a transmitir impulsos com cantos, são precisamente as componentes mais rápidas que ajudam a desenhar esses cantos. Quando as retiro, as transições ficam arredondadas.",
    ],
  ),
  s(
    "Ler níveis ou ler mudanças?",
    [
      fig(
        482,
        "O mesmo 10001101 em NRZ-L e NRZ-I, partindo do nível baixo.",
        grid(455),
        txt(30, 165, "NRZ-L", "ink", 48, "start"),
        trace(bits, 165),
        at(
          1,
          txt(30, 370, "NRZ-I", "ink", 48, "start"),
          trace("11110110", 370),
        ),
      ),
      row("Partimos de baixo. No NRZ-I, só o 1 troca o nível.", 1),
      row("Exemplo assíncrono · 1 start + 8 dados + 1 stop", 2),
    ],
    [
      "Um código de linha diz como desenhar os bits no fio. NRZ vem de non return to zero. Não somos obrigados a voltar a uma tensão neutra entre bits. Na variante L, de nível, escolhemos alto para um e baixo para zero. Repara na linha longa dos três zeros.",
      "Na variante I, de inversão, começa com o dedo à esquerda, em baixo. Lês um, trocas para cima. Nos três zeros seguintes ficas onde estás. Os dois uns seguidos fazem-te descer e subir. Agora tapa mentalmente os traços verticais. Se chegassem mil zeros, como sabias que eram mil e não mil e um? Os relógios das duas pontas podem andar a ritmos ligeiramente diferentes.",
      "Numa porta série assíncrona, por exemplo, combinamos o ritmo de antemão. Um bit de início, o start, marca onde começar a contar. Depois dos oito bits de dados vem um bit de paragem, o stop. Neste formato gastamos dez intervalos para enviar oito bits úteis.",
    ],
  ),
  s(
    "Um relógio dentro do sinal",
    [
      fig(
        480,
        "Em Manchester cada bit tem uma transição a meio. Outra solução transforma quatro zeros em 11110.",
        grid(262),
        txt(20, 174, "Manchester", "ink", 43, "start"),
        trace(Array.from(bits, (b) => (b === "1" ? "10" : "01")).join(""), 174),
        ...Array.from(bits, (_, i) => dot(420 + 160 * i, 174, 10, "orange")),
        at(
          1,
          txt(20, 365, "4B/5B", "ink", 46, "start"),
          box(367, 305, 400, 120),
          txt(567, 365, "0 0 0 0"),
          arrow(803, 365, 985, 365),
          box(1017, 305, 558, 120, "green"),
          txt(1296, 365, "1 1 1 1 0"),
        ),
      ),
      row("Manchester aqui usa 1 a descer e 0 a subir."),
      row("4 bits úteis ocupam 5 bits de linha.", 1),
    ],
    [
      "Também podemos recuperar o ritmo a partir do próprio sinal. Em Manchester garantimos uma mudança no meio de cada bit. Os pontos assinalam esses instantes. Se a mudança desce, lê um. Se sobe, lê zero. Há livros com a convenção trocada. Usa sempre a que o exercício pedir. Entre dois zeros há também uma descida na fronteira, que não deves ler como outro bit. O recetor consegue acertar o relógio, à custa de reservar dois meios intervalos por bit.",
      "Outra solução é trocar blocos de quatro bits por palavras de cinco, o código 4B/5B. A tabela foi escolhida para limitar sequências sem uns. Olha para os quatro zeros. Passam a quatro uns e um zero. Com NRZ-I, isso dá quatro inversões. Para transportar oitenta milhões de bits úteis por segundo precisamos de cem milhões de bits de linha por segundo.",
    ],
  ),
  escolha(
    "Quando se cruzam os sinais?",
    "Um cabo demora 5 µs por quilómetro. A e B estão a 80 km e começam a transmitir ao mesmo tempo, A a 2 Mbit/s e B a 8 Mbit/s. Quando se cruzam os primeiros sinais?",
    ["80 µs", "320 µs", "400 µs", "200 µs"],
    "D",
    "Os dois sinais percorrem o mesmo cabo à mesma velocidade.",
    [
      "Desenha o cabo com A à esquerda e B à direita. Imagina que conseguimos ver a frente de cada sinal. Em que instante se cruzam? Escreve também a distância do ponto de encontro a A. Assumimos que os sinais podem viajar em sentidos opostos.",
      "Um emissor coloca mais bits no cabo em cada segundo, mas a frente do sinal demora cinco microssegundos a percorrer um quilómetro nos dois sentidos. Como partiram juntos, têm de se encontrar a meio.",
      "São quarenta quilómetros de cada lado. Quarenta vezes cinco dá duzentos microssegundos. Quatrocentos seria o tempo de ponta a ponta. Oitenta e trezentos e vinte resultariam de dividir o percurso segundo os débitos dos emissores.",
    ],
  ),
  s(
    "Quantas escolhas cabem num gesto?",
    [
      fig(
        410,
        "A cada decisão binária duplica o número de mensagens possíveis.",
        ...[0, 1, 2, 3].map((d) =>
          at(
            d,
            ...Array.from({ length: 2 ** d }, (_, i) => {
              const x = 840 + ((i - (2 ** d - 1) / 2) * 1560) / 2 ** d;
              const parent =
                840 +
                ((Math.floor(i / 2) - (2 ** (d - 1) - 1) / 2) * 1560) /
                  2 ** (d - 1);
              return (
                (d
                  ? line(parent, d * 110 - 49, x, d * 110 + 4, "muted", 3)
                  : "") +
                txt(
                  x,
                  36 + d * 110,
                  d ? i.toString(2).padStart(d, "0") : "início",
                  d === 3 ? "blue" : "ink",
                )
              );
            }),
          ),
        ),
      ),
      eq("2³ = 8      ⇔      log₂ 8 = 3", 3),
      row("O logaritmo pergunta pelo expoente.", 3),
    ],
    [
      "Imagina que podes escolher uma de oito luzes e acender só essa. Antes de lhe dar um número, vamos construir a etiqueta de cada luz. Começamos sem ter feito escolha nenhuma.",
      "Com um bit separamos as luzes em duas metades. O primeiro algarismo diz se queres a metade da esquerda ou a da direita.",
      "Com o segundo bit dividimos cada metade ao meio. Já temos quatro grupos, cada um com duas luzes.",
      "O terceiro resolve o último empate. Oito etiquetas diferentes, três bits em cada uma. Lê a conta nos dois sentidos. Dois elevado a quanto dá oito? A essa pergunta chamamos logaritmo de oito na base dois. Quando vires logaritmo na calculadora, confirma a base. Aqui estamos a contar duplicações.",
    ],
  ),
  s(
    "Baud conta símbolos",
    [
      fig(
        375,
        "Quatro símbolos de dois bits em quatro milissegundos. Os dois do meio são iguais.",
        ...["00", "11", "11", "01"].map(
          (b, i) =>
            txt(430 + 340 * i, 36, b) +
            line(260 + i * 340, 77, 260 + i * 340, 318, "muted", 2, true),
        ),
        ...["11", "10", "01", "00"].map((b, i) =>
          txt(135, 99 + i * 65, b, "muted", 40),
        ),
        path("M 260 294 H 600 V 99 H 1280 V 229 H 1620", "blue", 8),
        txt(260, 349, "0"),
        txt(600, 349, "1 ms"),
        txt(1620, 349, "4 ms", "ink", 42, "end"),
      ),
      eq("1 000 baud × 2 bit/símbolo = 2 000 bit/s", 1),
      eq("R = Rₛ × log₂ M", 2),
    ],
    [
      "Um símbolo é uma escolha para um intervalo. Aqui podemos escolher entre quatro tensões. A etiqueta junto de cada tensão diz os bits que ela representa. Cada intervalo dura um milissegundo. Conta as escolhas na figura, mesmo onde a tensão não mudou.",
      "São quatro símbolos em quatro milissegundos, ou mil símbolos por segundo. Um símbolo por segundo é um baud. Mil são um quilobaud, escrito kbaud. Mesmo com dois onze seguidos só tens de contar o tempo. Cada escolha entrega dois bits, logo enviamos dois mil bits por segundo.",
      "Chamemos R ao débito binário e R com índice s ao débito de símbolos. M é o número de escolhas. Para M potência de dois, com todas as etiquetas usadas e sem redundância, multiplicas os símbolos por segundo pelos bits de cada símbolo.",
    ],
  ),
  s(
    "Nyquist limita o ritmo",
    [
      row("Canal passa-baixo ideal, sem ruído, de largura B."),
      fig(
        300,
        "Num milissegundo, para B igual a 3 kHz, há seis posições de símbolo.",
        ...Array.from(
          { length: 6 },
          (_, i) =>
            box(90 + 250 * i, 35, 250, 104) +
            txt(215 + i * 250, 87, String(i + 1)),
        ),
        line(90, 187, 1590, 187),
        line(90, 169, 90, 205),
        line(1590, 169, 1590, 205),
        txt(840, 247, "1 ms para B = 3 kHz"),
      ),
      eq("Rₛ máximo = 2B = 6 000 baud", 1),
      eq("R máximo = 2B × log₂ M", 2),
    ],
    [
      "Porque não encurtar indefinidamente o intervalo? Quando o canal arredonda os impulsos, um começa a interferir na leitura do seguinte. Queremos que cada impulso deixe os outros em paz pelo menos no instante em que vamos decidir.",
      "O resultado de Nyquist para este canal ideal dá até dois símbolos por segundo por hertz, com impulsos adequados. Três mil hertz dão seis mil símbolos por segundo, seis no milissegundo da figura. Um resultado relacionado diz que podes reconstruir uma onda sem frequências acima de B recolhendo mais de duas vezes B amostras por segundo, em condições ideais. Fazer mais medições da mesma onda não cria escolhas novas.",
      "Agora escolhe quantas etiquetas tens por posição. Com dois níveis transportas seis mil bits por segundo. Com quatro, doze mil. O dobro aplica-se aqui à largura do passa-baixo ideal. Não o transportes automaticamente para qualquer canal rádio.",
    ],
  ),
  q(
    "Quantos níveis são precisos?",
    [
      row(
        "Num canal passa-baixo ideal de 4 kHz, qual é o número mínimo de níveis para transmitir a 24 kbit/s?",
      ),
      opcoes(["3 níveis", "4 níveis", "8 níveis", "16 níveis"], "C", 3),
      eq("2 × 4 000 = 8 000 símbolos/s", 1),
      eq("24 000 / 8 000 = 3 bit/símbolo", 2),
    ],
    [
      "Queremos o menor alfabeto que chega ao objetivo, sem redundância. Tenta resolver antes de ouvires a conta. Se escolheste três, guarda esse número porque ele aparece mesmo na resolução.",
      "Como quero o menor número de níveis, uso todas as posições de símbolo disponíveis. Pelo limite de Nyquist tenho oito mil posições em cada segundo.",
      "Divido os vinte e quatro mil bits a transportar pelas oito mil posições. Preciso de três bits em cada uma. Atenção à unidade do resultado. Três é o comprimento da etiqueta.",
      "Cada um dos três bits tem duas possibilidades. Dois ao cubo dá oito etiquetas, desde zero zero zero até um um um. Preciso de oito níveis, a opção C. Quatro só dariam dezasseis quilobits por segundo. Dezasseis níveis também serviam, mas pediram o mínimo.",
    ],
  ),

  s(
    "Dar forma à portadora",
    [
      fig(
        542,
        "Três formas de modular a mesma onda para distinguir 0 e 1.",
        txt(710, 37, "0"),
        txt(1320, 37, "1"),
        line(1015, 80, 1015, 525, "muted", 3, true),
        ...["Amplitude", "Frequência", "Fase"].map((label, i) => {
          const y = 151 + i * 154;
          return at(
            i,
            txt(30, y, label, "ink", 46, "start"),
            line(405, y, 1625, y, "muted", 2),
            wave(405, y, 610, 3, i === 0 ? 25 : 60),
            wave(1015, y, 610, i === 1 ? 6 : 3, i === 2 ? -60 : 60),
          );
        }),
      ),
      row("A mesma duração, duas escolhas por linha."),
    ],
    [
      "Para ocupar uma faixa de rádio, partimos de uma onda regular, a portadora. Modular é alterar uma característica dessa onda de acordo com os dados. Assim deslocamos o espectro do sinal para uma faixa à volta da frequência da portadora. Começa pela altura da onda em relação à linha central, a amplitude. Aqui cresce ao passar de zero para um, sem mudar o número de voltas.",
      "Na segunda linha a altura mantém-se. O que muda é o número de voltas no mesmo tempo. O símbolo da direita usa uma frequência dupla da do símbolo da esquerda.",
      "Na última linha conta as voltas e mede a altura. São iguais. Olha agora para o arranque de cada símbolo. Um sobe e o outro desce. Mudámos a posição dentro do ciclo, a fase, em meia volta, ou cento e oitenta graus.",
    ],
  ),
  q(
    "Quantas fases tem o rádio?",
    [
      row("O rádio envia 60 kbit/s a 12 kbaud."),
      row("Só varia a fase. Não há bits extra."),
      eq("60 000 / 12 000 = 5 bit/símbolo", 1),
      eq("2⁵ = 32 fases", 2),
      fig(
        217,
        "As fases usadas distribuem-se uniformemente por uma volta.",
        at(
          2,
          ...Array.from({ length: 32 }, (_, i) =>
            dot(
              502 + 95 * Math.cos((i * Math.PI) / 16),
              108 + 95 * Math.sin((i * Math.PI) / 16),
              7,
              i === 0 ? "orange" : "blue",
            ),
          ),
          txt(1040, 108, "360° / 32 = 11,25°"),
        ),
      ),
    ],
    [
      "Se tivesses de construir o seletor de fase deste rádio, quantas posições teria? Experimenta chegar ao resultado e dizer em voz alta o que medes em cada passo. Podes supor que todas as combinações são usadas.",
      "Dividindo os bits por segundo pelos símbolos por segundo, os segundos desaparecem e os dois prefixos quilo também. Sobram cinco bits por símbolo. Um seletor de cinco posições nem conseguiria representar as oito combinações de três bits.",
      "Precisamos de duas opções para cada um dos cinco bits. São trinta e duas fases. Se as espalharmos uniformemente por uma volta, duas vizinhas distam só onze vírgula vinte e cinco graus. Uma pequena incerteza na fase começa a fazer diferença.",
    ],
  ),
  s(
    "Ler uma constelação",
    [
      fig(
        543,
        "Dezasseis símbolos combinam quatro valores em cada eixo. A amostra cai perto de 1101.",
        arrow(43, 242, 774, 242, "muted", 3),
        arrow(403, 522, 403, 12, "muted", 3),
        ...["00", "01", "11", "10"].map((a, i) =>
          ["00", "01", "11", "10"]
            .map((b, j) => {
              const x = 136 + 178 * j,
                y = 50 + 128 * i;
              return dot(x, y, 12, "blue") + txt(x, y + 35, a + b, "ink", 37);
            })
            .join(""),
        ),
        txt(855, 84, "16-QAM", "ink", 58, "start"),
        txt(855, 189, "4 × 4 posições", "blue", 48, "start"),
        at(
          1,
          dot(359, 291, 10, "orange"),
          line(355, 295, 325, 305, "orange", 4),
          txt(855, 312, "Amostra perto de 1101", "orange", 48, "start"),
        ),
        at(2, txt(855, 447, "16 pontos ⇒ 4 bit/símbolo", "ink", 48, "start")),
      ),
      row("Cada ponto representa uma onda possível."),
    ],
    [
      "Podemos combinar duas cópias da portadora desfasadas de um quarto de volta, em quadratura. Escolhemos quanto de cada uma somar. Daí o nome modulação de amplitude em quadratura, ou QAM, de quadrature amplitude modulation. As duas quantidades são as coordenadas do ponto. A distância ao centro dá a amplitude resultante e a direção dá a fase. O mapa chama-se constelação.",
      "O recetor estima as duas coordenadas. Com ruído a amostra laranja fica um pouco ao lado. Neste exemplo escolhemos o ponto azul mais próximo, com etiqueta um um zero um. Repara que um vizinho horizontal troca só um bit.",
      "Quatro valores em cada eixo dão dezasseis pontos ao todo. O dezasseis em 16-QAM conta pontos. Cada etiqueta tem quatro bits.",
    ],
  ),
  escolha(
    "Duas modulações",
    "X usa 4-QAM a 300 kbaud. Y usa 16-QAM a 150 kbaud. Quanto demora cada rádio a emitir 1 200 bits, sem bits adicionais?",
    [
      "X 2 ms · Y 2 ms",
      "X 4 ms · Y 8 ms",
      "X 2 ms · Y 1 ms",
      "X 1 ms · Y 2 ms",
    ],
    "A",
    "X usa 600 símbolos. Y usa 300 símbolos.",
    [
      "Temos duas maneiras de enviar os mesmos mil e duzentos bits. Escreve os dois tempos e escolhe a linha correspondente.",
      "Quatro pontos permitem dois bits por símbolo. Dezasseis permitem quatro. Portanto, em X preciso de seiscentos símbolos e em Y só de trezentos. Falta ver quanto dura cada sequência.",
      "Em cada milissegundo, X envia trezentos símbolos e Y envia cento e cinquenta. As duas sequências duram dois milissegundos. Quem escolheu B tratou cada símbolo como um bit. Comparar apenas as constelações ou apenas os ritmos também nos daria um vencedor que não existe.",
    ],
  ),
  q(
    "Em que unidade respondes?",
    [
      row("Um emissor usa 16-QAM, sem redundância."),
      table([
        ["Débito binário", "Débito de símbolos"],
        ["100 kbit/s", "?"],
        ["?", "15 kbaud"],
      ]),
      eq("100 000 / 4 = 25 000 baud", 1),
      eq("15 000 × 4 = 60 000 bit/s", 2),
    ],
    [
      "Resolve as duas linhas. Na primeira, escreve a resposta em baud e depois em quilobaud. Na segunda, dá o resultado em bits por segundo. O mesmo aparelho pode trabalhar a ritmos diferentes.",
      "Cada símbolo leva quatro bits. Para agrupar cem mil bits em conjuntos de quatro, divido por quatro. Vinte e cinco mil baud e vinte e cinco quilobaud são a mesma resposta. Vinte e cinco baud, sem o quilo, só dariam cem bits por segundo.",
      "Na volta já sabemos quantos grupos saem por segundo. Multiplicamos quinze mil por quatro. Obtemos sessenta mil bits por segundo. Se alguma vez hesitares entre multiplicar e dividir, desenha três grupos e conta os doze bits.",
    ],
  ),
  s(
    "Onde viaja o sinal?",
    [
      fig(
        517,
        "Um par entrançado, um cabo coaxial e uma fibra vistos de lado.",
        txt(25, 75, "Par entrançado", "ink", 46, "start"),
        wave(456, 75, 590, 4, 36),
        wave(456, 75, 590, 4, -36, "orange"),
        txt(1110, 75, "dois condutores", "muted", 43, "start"),
        at(
          1,
          txt(25, 247, "Coaxial", "ink", 46, "start"),
          box(456, 196, 590, 102, "muted"),
          line(456, 247, 1046, 247, "orange", 13),
          txt(1110, 247, "blindagem à volta", "muted", 43, "start"),
        ),
        at(
          2,
          txt(25, 422, "Fibra ótica", "ink", 46, "start"),
          box(456, 357, 590, 130),
          path(
            "M456 422 L515 364 L633 480 L751 364 L869 480 L987 364 L1046 422",
            "orange",
            6,
          ),
          txt(1110, 422, "luz guiada", "muted", 43, "start"),
        ),
      ),
      row("No ar, a energia pode espalhar-se em várias direções.", 2),
    ],
    [
      "No cobre podemos medir a diferença de tensão entre dois fios. Se ambos apanharem a mesma perturbação, a diferença quase não muda. Entrançá-los ajuda a expô-los de forma parecida às interferências. UTP é a sigla inglesa para par entrançado sem blindagem.",
      "No coaxial, o condutor central e a malha exterior partilham um eixo. A malha ajuda a proteger o sinal de interferências externas. Ainda assim, quanto mais cabo atravessas, menos potência costuma sobrar.",
      "Na fibra é a luz que fica guiada no núcleo. A fibra multimodo admite vários modos de propagação, que podem chegar em tempos diferentes e alargar o impulso. A monomodo evita esse efeito. Em rádio dispensamos o guia físico, mas a energia espalha-se pelo espaço.",
    ],
  ),
  s(
    "Decibéis medem razões",
    [
      row("Potência em watt (W). Um miliwatt (mW) é 0,001 W."),
      eq("Ganho = potência à saída / potência à entrada"),
      table(
        [
          ["Razão", "Expoente de 10", "Ganho em decibéis"],
          ["100", "2", "+20 dB"],
          ["1", "0", "0 dB"],
          ["0,01", "−2", "−20 dB"],
        ],
        [1, 1, 1, 1],
      ),
      eq("Ganho em dB = 10 × log₁₀(razão)", 1),
    ],
    [
      "A potência diz quanta energia passa por segundo. Se entrarem dois miliwatts num dispositivo e saírem duzentos, a potência multiplicou-se por cem. Esse fator é o ganho. Uma razão abaixo de um significa que perdemos parte da potência.",
      "Agora perguntamos a que expoente temos de elevar dez para obter a razão. É o logaritmo na base dez. Multiplicamos esse expoente por dez para obter decibéis, dB. Se só sair uma centésima parte, ou seja, dez elevado a menos dois, o ganho é menos vinte decibéis. Também dizemos que a atenuação é de vinte decibéis. Para desfazer a conta, divide os decibéis por dez e usa o resultado como expoente de dez.",
    ],
  ),
  s(
    "A referência muda o número",
    [
      row("dBW compara com 1 W. dBm compara com 1 mW."),
      table(
        [
          ["Potência", "Em dBW", "Em dBm"],
          ["1 W", "0", "30"],
          ["100 mW", "−10", "20"],
          ["1 mW", "−30", "0"],
        ],
        [0, 0, 1, 1],
      ),
      eq("P em dBm = P em dBW + 30", 2),
      row("Um ganho em dB soma-se à potência em dBm.", 2),
    ],
    [
      "Um ganho sozinho não diz quanta potência temos. Para dizer uma potência em escala logarítmica, fixamos a referência. Um watt comparado com um watt dá uma razão de um, zero dBW. Comparado com um miliwatt dá mil, ou trinta dBm.",
      "Experimenta com cem miliwatts. São um décimo de watt, logo menos dez dBW. São cem vezes um miliwatt, logo vinte dBm. Uma potência escrita com sinal negativo nesta escala continua a corresponder a energia a passar.",
      "A diferença é sempre trinta. E há uma vantagem prática. Multiplicar razões soma os expoentes de dez. Portanto, em decibéis, somas os ganhos de cada andar e subtrais as atenuações. Nunca somes duas potências em dBm para obter a potência total.",
    ],
  ),
  q(
    "Quanta potência chega?",
    [
      fig(
        226,
        "Emissão de vinte dBm, seguida de uma perda de trinta dB e um ganho de dez dB.",
        ...["20 dBm", "perda de 30 dB", "ganho de 10 dB", "? mW"].map(
          (v, i) =>
            box(
              10 + 434 * i,
              55,
              358,
              112,
              i === 1 ? "red" : i === 2 ? "green" : "blue",
            ) +
            txt(189 + 434 * i, 111, v, "ink", 40) +
            (i < 3 ? arrow(377 + 434 * i, 111, 434 + 434 * i, 111) : ""),
        ),
      ),
      eq("20 dBm − 30 dB = −10 dBm", 1),
      eq("−10 dBm + 10 dB = 0 dBm", 2),
      eq("10⁰ × 1 mW = 1 mW", 3),
    ],
    [
      "O sinal percorre um cabo e depois entra num amplificador. Lê o desenho da esquerda para a direita. Quero a potência à saída em miliwatts. Antes da conta, decide se esperas mais ou menos potência do que à entrada.",
      "Uma perda de trinta significa que o ganho é negativo. Tiras trinta aos vinte e ficas com menos dez dBm. Em unidades lineares, os cem miliwatts iniciais foram divididos por mil.",
      "O amplificador multiplica por dez, portanto soma dez decibéis. Chegas a zero dBm. Se achaste que tinhas perdido o sinal todo, volta à referência.",
      "Dez elevado a zero dá um. Temos precisamente um miliwatt. Confere a perda líquida de vinte decibéis, que deixa passar um centésimo da potência inicial.",
    ],
  ),
  s(
    "A distância entre duas cristas",
    [
      fig(
        334,
        "A distância que separa duas cristas é um comprimento de onda.",
        wave(80, 134, 1520, 2, 100),
        line(270, 47, 270, 303, "muted", 3, true),
        line(1030, 47, 1030, 303, "muted", 3, true),
        arrow(632, 275, 270, 275),
        arrow(681, 275, 1030, 275),
        txt(655, 275, "λ", "orange", 53),
        txt(1326, 283, "distância", "muted"),
      ),
      eq("λ = v / f", 1),
      eq("300 000 000 / 2 400 000 000 = 0,125 m", 2),
    ],
    [
      "Façamos uma fotografia da onda num único instante. Agora na horizontal percorres metros. A distância de uma crista à seguinte é o comprimento de onda. Usamos a letra grega lambda. Se estivesses parado num sítio a ver cristas passar, medirias antes o período em segundos.",
      "Durante um período a onda percorre precisamente um comprimento de onda. Multiplica a velocidade de propagação v pelo período. Como o período é um sobre a frequência, podes dividir a velocidade pela frequência.",
      "No espaço livre usamos cerca de trezentos milhões de metros por segundo. A dois vírgula quatro gigahertz, ou dois mil e quatrocentos milhões de ciclos por segundo, cada onda ocupa doze centímetros e meio. Duplicar a frequência reduz essa distância para metade.",
    ],
  ),
  q(
    "Mais longe, quanto se perde?",
    [
      row("Espaço livre. Antenas ideais iguais em todas as direções."),
      row("A distância d duplica e a frequência também."),
      eq("Pᵣ / Pₜ = (λ / (4πd))²"),
      eq("Nova razão / razão inicial = (½ / 2)² = 1/16", 1),
      eq("10 × log₁₀(1/16) ≈ −12,04 dB", 2),
    ],
    [
      "Chamemos P com índice r à potência recebida e P com índice t à transmitida. Nesta fórmula de espaço livre, pi vale aproximadamente três vírgula catorze. A energia espalha-se sobre uma esfera e a área cresce com o quadrado da distância. Se mantivermos a potência emitida e duplicarmos distância e frequência, que fração da potência recebida fica?",
      "A frequência duplicou, logo lambda caiu para metade. Em baixo a distância duplicou. Dentro dos parênteses ficamos com um quarto do valor inicial. Falta elevar ao quadrado. Sobra um dezasseis avos.",
      "Na calculadora, o logaritmo decimal de um sobre dezasseis vezes dez dá cerca de menos doze decibéis. A atenuação aumentou doze decibéis. Paredes e reflexões podem mudar bastante o resultado real.",
    ],
  ),

  s(
    "O limite imposto pelo ruído",
    [
      fig(
        227,
        "Um desvio igual é tolerável com dois níveis mas muda a decisão com quatro.",
        ...[2, 4].map((n, i) => {
          const x = 150 + i * 850;
          return (
            txt(x + 245, 35, n + " níveis") +
            line(x, 138, x + 490, 138, "muted", 3) +
            Array.from({ length: n }, (_, j) =>
              dot(x + (490 * j) / (n - 1), 138, 13),
            ).join("") +
            arrow(x + 3, 88, x + 116, 88, "orange") +
            dot(x + 116, 138, 10, "orange") +
            line(
              x + 245 / (n - 1),
              78,
              x + 245 / (n - 1),
              205,
              "muted",
              3,
              true,
            )
          );
        }),
      ),
      row("Relação sinal/ruído (SNR) = Pᵣ / N", 1),
      eq("C = B × log₂(1 + SNR)", 2),
      row("B = 100 kHz e SNR = 7 dão C = 300 kbit/s.", 2),
    ],
    [
      "Voltemos à tentação de pôr mais níveis no mesmo espaço. Envia o primeiro ponto azul em cada régua. O ruído empurra as duas amostras a mesma distância para a direita. Na segunda régua já passámos a fronteira a tracejado. O recetor escolhe o vizinho.",
      "Comparamos a potência recebida do sinal com a potência de ruído N na banda, ambas na mesma unidade. A razão é a SNR, do inglês signal to noise ratio. Sete significa que o sinal tem sete vezes a potência do ruído.",
      "Para ruído branco gaussiano aditivo, o modelo habitual de ruído aleatório somado ao sinal, Shannon dá o limite teórico C em bits por segundo para comunicação com erro arbitrariamente pequeno. Soma um a sete. O logaritmo de oito na base dois dá três. Multiplica pelos cem mil hertz. Um equipamento real pode ficar aquém deste limite.",
    ],
  ),
  q(
    "Entram 20 ou 100 na fórmula?",
    [
      row("B = 50 kHz. A relação sinal/ruído é de 20 dB."),
      row("Qual é a capacidade de Shannon?"),
      eq("SNR = 10<sup>20/10</sup> = 100", 1),
      eq("log₂ 101 = log₁₀ 101 / log₁₀ 2 ≈ 6,658", 2),
      eq("C ≈ 50 000 × 6,658 ≈ 333 kbit/s", 3),
    ],
    [
      "O recetor dá a relação entre as potências em decibéis. O teu colega soma um a vinte, outro soma um a cem. Escolhe uma das contas, justifica a escolha e tenta obter o resultado mesmo sem tecla de logaritmo na base dois.",
      "A fórmula de Shannon usa a razão linear. Divido vinte por dez e elevo dez ao resultado. São cem unidades de potência de sinal por cada unidade de ruído.",
      "Somamos um e obtemos cento e um. Para mudar de base, divide o logaritmo decimal de cento e um pelo de dois. O resultado deve estar entre seis e sete, porque cento e um fica entre sessenta e quatro e cento e vinte e oito.",
      "Multiplica pelos cinquenta mil hertz. Ficas perto dos trezentos e trinta e três mil bits por segundo.",
    ],
  ),
  q(
    "Que potência tenho de emitir?",
    [
      row("Meta teórica de 600 kbit/s numa banda de 200 kHz."),
      row("Ruído de 2 µW. Só chega 1/1 000 da potência."),
      eq("C / B = 3  ⇒  1 + Pᵣ / N = 2³ = 8", 1),
      eq("Pᵣ = (8 − 1) × 2 µW = 14 µW", 2),
      eq("Pₜ = 1 000 × 14 µW = 14 mW", 3),
    ],
    [
      "Um microwatt, escrito com a letra grega mu seguida de W, é a milionésima parte do watt. A pergunta pede a menor potência à saída do emissor para o limite de Shannon atingir a meta. Tenta resolver de trás para a frente.",
      "Dividindo a capacidade pela largura de banda, obtemos três. Esse é o resultado do logaritmo na base dois. Portanto, o que estava lá dentro tem de valer dois elevado a três, ou seja, oito.",
      "Retira o um antes de multiplicar pelo ruído. Precisamos de sete vezes dois microwatts, catorze microwatts no recetor.",
      "Se de cada mil só chega um, temos de lançar mil vezes mais. Catorze mil microwatts equivalem a catorze miliwatts. Parar no passo anterior dava a potência certa na ponta errada.",
    ],
  ),
  q(
    "Mais banda rende mais por hertz?",
    [
      row("Eficiência espetral = C / B, em bit/s por Hz."),
      row("Pᵣ fixa. Cada hertz acrescenta o mesmo ruído N₀."),
      eq("N = N₀ × B"),
      table(
        [
          ["Banda", "SNR", "C / B", "Capacidade"],
          ["10 kHz", "6", "log₂ 7 ≈ 2,81", "≈ 28,1 kbit/s"],
          ["20 kHz", "3", "log₂ 4 = 2", "40 kbit/s"],
        ],
        [0, 0, 1],
      ),
      row("Aproximar as antenas também muda a SNR.", 2),
    ],
    [
      "Por cada hertz ocupado, quantos bits conseguimos transportar num segundo? É isso que mede a eficiência espetral. N com índice zero é a potência de ruído por hertz, em watts por hertz. Se duplicarmos a banda mantendo a mesma potência de sinal recebida, o que acontece à eficiência e à capacidade?",
      "Entra o dobro do ruído. A razão passa de seis para três. Por hertz descemos para dois bits por segundo. Mas agora temos vinte mil hertz. No total subimos para quarenta quilobits por segundo. Se o enunciado fixasse a própria SNR, a eficiência ficaria constante.",
      "Em espaço livre, mantendo a potência transmitida e a frequência, reduzir a distância aumenta a potência recebida. Com a mesma banda e o mesmo ruído, sobe a eficiência. Antes de escolheres uma opção, procura sempre o que ficou fixo.",
    ],
  ),
  pausa(
    "Aceitavas a proposta?",
    [
      row(
        "Um fornecedor promete 18 kbit/s num canal passa-baixo de 3 kHz. Usa 16 níveis. A potência do sinal recebido vale 15 vezes a do ruído. É possível? Justifica com os dois limites estudados.",
      ),
      row("Nyquist · 2 × 3 000 × log₂ 16 = 24 000 bit/s", 1),
      row("Shannon · 3 000 × log₂(1 + 15) = 12 000 bit/s", 2),
      eq("18 kbit/s ultrapassam os 12 kbit/s.", 3),
    ],
    [
      "Imagina que tens de assinar a aceitação desta ligação. O fornecedor trouxe três números e uma promessa. Há duas contas possíveis e cada uma responde a uma pergunta diferente. Faz as duas antes de dares o veredito.",
      "Se o canal passa-baixo fosse ideal e sem ruído, o ritmo máximo seria seis mil símbolos por segundo. Com quatro bits em cada símbolo, obteríamos o limite de vinte e quatro mil bits por segundo. Até aqui a proposta parece razoável.",
      "Mas conhecemos também a razão entre as potências. Quinze já é uma razão linear. Somo um e o logaritmo de base dois de dezasseis é quatro. Desta vez multiplico pela banda, sem o fator dois.",
      "Ficamos com um teto de doze quilobits por segundo. As duas restrições aplicam-se em simultâneo. Basta violar uma delas para recusar a proposta. Mesmo que o fornecedor oferecesse mais níveis, o limite imposto pelo ruído continuaria a ser o mesmo.",
    ],
  ),
];
