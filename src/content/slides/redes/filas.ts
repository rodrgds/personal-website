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

function timeAxis(y: number, last: number, unit: string) {
  const scale = 1320 / last;
  return (
    arrow(185, y, 1585, y) +
    txt(1650, y, unit, "ink", 38, "end") +
    Array.from(
      { length: last + 1 },
      (_, i) =>
        line(200 + i * scale, y - 7, 200 + i * scale, y + 7, "ink", 3) +
        txt(200 + i * scale, y + 40, String(i), "ink", 38),
    ).join("")
  );
}

function state(n: number) {
  const x = 160 + n * 420;
  return box(x - 68, 100, 136, 100, "blue") + txt(x, 150, String(n), "blue");
}

export default [
  s(
    "Quando começa a espera?",
    [
      row("Uma saída, um pacote de cada vez, pela ordem de chegada."),
      fig(
        325,
        "A sai entre zero e quatro. B chega no instante um, espera três milissegundos e sai entre quatro e seis.",
        txt(125, 68, "A"),
        box(200, 24, 880, 88),
        txt(640, 68, "transmissão", "blue"),
        txt(125, 175, "B"),
        dot(420, 175, 10, "orange"),
        at(
          1,
          box(420, 131, 660, 88, "orange"),
          txt(750, 175, "espera", "orange"),
          box(1080, 131, 440, 88, "blue"),
          txt(1300, 175, "serviço", "blue"),
        ),
        timeAxis(253, 6, "ms"),
      ),
      eq("B · 3 ms de espera + 2 ms de serviço", 1),
      row("Atraso nesta saída = 6 − 1 = 5 ms.", 2),
    ],
    [
      "Imagina dois pacotes à porta de saída de um router. Chamamos interface ao ponto onde o router se liga ao meio. Aqui a interface faz de servidor. Põe os bits na ligação, um pacote de cada vez. O pacote A começa logo a sair. Um milissegundo depois chega B, o ponto laranja. B precisa de dois milissegundos de transmissão. Em que instante achas que o último bit de B consegue sair?",
      "A ainda ocupa a saída até aos quatro milissegundos. Por isso B espera três, mesmo sem ter mais ninguém à sua frente na zona de espera. A seguir recebe o seu serviço, que aqui significa transmitir os bits.",
      "O relógio marca seis quando B sai, mas ele chegou ao fim de um. Passou cinco milissegundos no sistema. O tempo de propagação até à outra ponta fica fora desta medição.",
    ],
  ),
  q(
    "O servidor dá conta do recado?",
    [
      row(
        "Chegam em média 150 pacotes/s, de 500 octetos em média. A saída transmite a 1 Mbit/s.",
      ),
      table(
        [
          ["Grandeza", "Como se calcula", "Valor"],
          ["Chegadas λ", "Dado do enunciado", "150 pacotes/s"],
          ["Serviço médio", "4 000 bit / 10⁶ bit/s", "4 ms"],
          ["Capacidade μ", "1 / 0,004 s", "250 pacotes/s"],
          ["Intensidade ρ", "λ / μ = 150 / 250", "0,6"],
        ],
        [1, 1, 1, 2, 2],
      ),
      row("Em média, chegam 0,6 segundos de trabalho por segundo.", 2),
    ],
    [
      "Cento e cinquenta parece muito ou pouco? Para responder, traduz a velocidade da saída para pacotes por segundo. Antes de calcular, confirma se o comprimento está em bits ou em octetos. E distingue a rapidez com que o servidor consegue trabalhar do número de pacotes que efetivamente lhe chegam.",
      "A letra lambda, λ, mudou de significado desde a física. Numa fila, mede a taxa média de chegadas por segundo. Cada pacote traz em média quatro mil bits. Dividindo pela capacidade em bits por segundo, obtemos quatro milésimos de segundo de trabalho por pacote.",
      "A taxa de serviço, mi, escreve-se μ. Sozinha é uma taxa. Antes de um s, em µs, a letra indica o prefixo micro. Sempre ocupada, esta saída conseguiria servir duzentos e cinquenta pacotes por segundo. A intensidade de tráfego, ró, é a razão entre chegadas e capacidade. Sobra margem em média. Ainda podes ter espera se vários pacotes chegarem quase juntos.",
    ],
  ),
  s(
    "A lei de Little vista no tempo",
    [
      row("Observa dez segundos. Entram e saem três pacotes."),
      fig(
        328,
        "Três intervalos de permanência com durações de dois, cinco e três segundos somam dez pacotes vezes segundo.",
        ...[
          [0, 2],
          [1, 5],
          [5, 3],
        ].map(
          ([start, duration], i) =>
            txt(120, 39 + 78 * i, ["A", "B", "C"][i]) +
            box(200 + 132 * start, 8 + 78 * i, 132 * duration, 62) +
            txt(
              200 + 132 * (start + duration / 2),
              39 + 78 * i,
              duration + " s",
              "blue",
              40,
            ),
        ),
        timeAxis(260, 10, "s"),
      ),
      eq("N = (2 + 5 + 3) / 10 = 1 pacote", 1),
      eq("N = λT = (3/10) × (10/3)", 2),
    ],
    [
      "Cada barra mostra o tempo total que um pacote permaneceu no sistema. Imagina uma fotografia a cada instante. Ao fim de um segundo e meio verias dois pacotes. Perto do fim não verias nenhum. Como calculas o número médio de pacotes presentes, a que vamos chamar N?",
      "Soma a duração das barras, incluindo as partes que se sobrepõem, porque aí estão dois pacotes. São dez pacotes vezes segundo. Divide pelos dez segundos observados. Em média está presente um pacote.",
      "Nesses dez segundos entraram três pacotes. A taxa é três décimos de pacote por segundo. Multiplica-a pela permanência média T, dez terços de segundo. Esta é a lei de Little. Vale em regime estável, mesmo com chegadas irregulares. Usa sempre a taxa de quem entra na zona que estás a medir.",
    ],
  ),
  q(
    "Quem pesa mais na média?",
    [
      row(
        "Dois fluxos partilham a saída. Sem perdas. Qual é a permanência média de um pacote escolhido ao acaso?",
      ),
      fig(
        250,
        "Por cada dez pacotes, nove são de voz e um é de ficheiros.",
        ...Array.from({ length: 10 }, (_, i) =>
          box(58 + i * 158, 12, 143, 72, i === 9 ? "orange" : "blue"),
        ),
        txt(58, 145, "Voz · 90 pacotes/s, 10 ms", "blue", 44, "start"),
        txt(1623, 145, "Ficheiros · 10 pacotes/s, 50 ms", "orange", 44, "end"),
        at(
          1,
          txt(58, 220, "90 × 0,010 = 0,9 pacotes", "blue", 44, "start"),
          txt(1623, 220, "10 × 0,050 = 0,5 pacotes", "orange", 44, "end"),
        ),
      ),
      eq("T = (0,9 + 0,5) / (90 + 10) s = 14 ms", 2),
    ],
    [
      "Uma medição separou o tráfego de voz dos pacotes de ficheiros. Dentro de cada grupo já conheces o tempo médio passado na saída. Queres agora uma média por pacote, juntando os dois grupos. Daria trinta milissegundos, a meio caminho entre dez e cinquenta? Pensa no que verias numa amostra de cem chegadas.",
      "Nessa amostra esperas noventa pacotes de voz. Aplica Little a cada grupo, com os tempos em segundos. A voz contribui com zero vírgula nove pacotes presentes em média e os ficheiros com meio pacote.",
      "Ao todo, um vírgula quatro pacotes para cem chegadas por segundo. Divide a ocupação pela taxa de entrada. O resultado, catorze milissegundos, fica perto do atraso da voz porque quase todos os pacotes são de voz.",
    ],
  ),
  s(
    "Que história conta M/M/1?",
    [
      row("Lê por ordem · chegadas / serviço / servidores."),
      fig(
        285,
        "Chegadas aleatórias podem estar muito próximas. A intervalos fixos ficam igualmente espaçadas.",
        ...[
          [0.04, 0.07, 0.31, 0.52, 0.54, 0.59, 0.96],
          [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95],
        ].map((xs, i) => {
          const y = 70 + i * 131;
          return (
            txt(365, y, i ? "Regulares" : "Aleatórias", "ink", 44, "end") +
            arrow(410, y, 1620, y, "muted", 4) +
            xs
              .map((x) => dot(410 + 1180 * x, y, 13, i ? "green" : "blue"))
              .join("")
          );
        }),
      ),
      row(
        "M · intervalos exponenciais. D · duração fixa.<br>G · distribuição geral. 1 · uma saída.",
        1,
      ),
      row("M/M/1 sem limite de lugares · estável se ρ &lt; 1.", 2),
    ],
    [
      "Os dois desenhos têm sete chegadas no mesmo intervalo. Só o de cima tem grupos quase colados. Precisamos de descrever mais do que uma média. Uma distribuição diz quão prováveis são os vários valores de uma duração. A notação de Kendall começa por descrever os intervalos entre chegadas e depois as durações dos serviços.",
      "M significa sem memória. Na primeira posição, os intervalos são independentes e exponenciais. São chegadas de Poisson. Já teres esperado muito não torna a próxima chegada mais iminente. O segundo M aplica a mesma ideia ao serviço, independente das chegadas. D indica um tempo constante e G admite uma distribuição geral.",
      "Um servidor, sem quarto campo, tem aqui espaço ilimitado. Para ter médias estáveis em M/M/1, precisa de conseguir servir mais do que chega. A igualdade já é problemática por causa das flutuações.",
    ],
  ),
  s(
    "Há quanto tempo esperas?",
    [
      row(
        "Chega em média um pacote por segundo. Quanto falta para o próximo, 0,8 s depois da última chegada?",
      ),
      fig(
        302,
        "No processo periódico conhecemos a próxima chegada. Na chegada aleatória sem memória o tempo que já passou não entra no cálculo.",
        txt(176, 65, "Regular"),
        txt(176, 195, "Aleatório"),
        ...[65, 195].map(
          (y) => line(408, y, 1550, y, "muted", 4) + dot(408, y, 17, "ink"),
        ),
        line(1048, 10, 1048, 245, "orange", 5, true),
        txt(1048, 272, "agora", "orange", 39),
        at(1, dot(1208, 65, 17, "green"), txt(1350, 27, "0,2 s", "green")),
        at(2, txt(1350, 151, "em média 1 s", "blue")),
      ),
      row("D · falta exatamente 0,2 s.", 1),
      row("M · a espera média a partir de agora ainda é de 1 s.", 2),
    ],
    [
      "A média das chegadas é a mesma nos dois casos. O ponto preto marca o último pacote e passaram oito décimos de segundo sem chegar mais nenhum. No primeiro caso, os pacotes chegam com um intervalo de um segundo certo. No segundo, temos chegadas de Poisson. Sabes em que caso consigo pôr o dedo no instante da próxima chegada?",
      "Com o relógio regular sei exatamente o que falta. Já passaram oito décimos de segundo, faltam dois décimos. O passado foi útil para prever o futuro.",
      "Com intervalos exponenciais, o tempo que já esperei não muda a distribuição do que falta esperar. Neste exemplo ainda falta um segundo em média. Pode chegar já ou demorar muito mais. É este o sentido da expressão sem memória. É também por isso que, ao encontrar um pacote em serviço exponencial, ainda conto com um serviço médio inteiro até ele sair.",
    ],
  ),
  s(
    "A probabilidade de cada estado",
    [
      row(
        "Estado n · há n pacotes no sistema, incluindo o que sai.<br>P(n) é a fração do tempo passada nesse estado.",
      ),
      fig(
        290,
        "As chegadas fazem avançar um estado. Os fins de serviço fazem recuar um estado.",
        ...[0, 1, 2, 3].map(state),
        txt(1580, 150, "…"),
        ...[0, 1, 2].map((i) => {
          const x = 160 + 420 * i;
          return (
            arrow(x + 75, 117, x + 345, 117, "blue") +
            txt(x + 210, 67, "λ", "blue") +
            arrow(x + 345, 183, x + 75, 183, "green") +
            txt(x + 210, 232, "μ", "green")
          );
        }),
      ),
      eq("P(n) × λ = P(n + 1) × μ", 1),
      eq("P(n) = (1 − ρ) × ρ<sup>n</sup>", 2),
    ],
    [
      "Escolhe um instante ao acaso numa fila M/M/1 estável. A probabilidade de encontrares dois pacotes é a fração do tempo em que lá estão dois. Uma chegada move-te para a direita. Uma partida move-te para a esquerda. Repara que, por mais pessoas que esperem, só um servidor termina trabalho de cada vez.",
      "Imagina uma fronteira entre dois estados vizinhos. Cada passagem para a direita terá de ser compensada por uma para a esquerda, em média. Multiplica a fração do tempo em cada lado junto à fronteira pela respetiva taxa de passagem.",
      "Divide os dois lados por mi. A razão entre lambda e mi é ró, portanto cada estado tem a probabilidade do anterior multiplicada por ró. No zero, a linha está livre durante a fração um menos ró. Para chegar ao estado n, multiplica por ró n vezes.",
    ],
  ),
  q(
    "A linha está livre 20 % do tempo",
    [
      row(
        "M/M/1 · 400 saídas/s, média de 750 octetos.<br>Qual é C? Com que probabilidade há 2 ou mais pacotes?",
      ),
      eq("ρ = 0,8  ·  μ = 400/0,8 = 500 pacotes/s", 1),
      eq("C = 500 × 6 000 = 3 000 000 bit/s", 1),
      eq("P(0) = 0,2  ·  P(1) = 0,2 × 0,8 = 0,16", 2),
      eq("P(n ≥ 2) = 1 − 0,2 − 0,16 = 64 %", 3),
    ],
    [
      "Tens uma medição das saídas e do tempo de inatividade. Recupera a velocidade da ligação e depois a probabilidade pedida. Sublinha pelo menos. A resposta tem de incluir instantes em que encontras três, quatro ou mais pacotes. Há uma maneira de o fazer com apenas duas probabilidades.",
      "A linha trabalha oitenta por cento do tempo. Como a fila é estável e não há perdas, entram tantos pacotes como saem em média. Divide quatrocentos por zero vírgula oito. Cada pacote traz seis mil bits e a linha suporta três megabits por segundo.",
      "O estado vazio ocupa vinte por cento do tempo. Um pacote sozinho ocupa dezasseis por cento. Nesse caso há transmissão mas ninguém à espera. Por isso, se «fila vazia» incluir o servidor, a resposta é vinte por cento. Se a pergunta for «ninguém à espera», junta os dois estados. Dá trinta e seis por cento.",
      "Retira esses dois casos de cem por cento. Sobram sessenta e quatro por cento. Exatamente dois teria probabilidade bem menor, doze vírgula oito por cento.",
    ],
  ),
  s(
    "A espera e o serviço",
    [
      row(
        "M/M/1 estável · uma chegada encontra N pacotes em média. Cada um ainda custa 1/μ segundos em média.",
      ),
      eq("Espera T<sub>w</sub> = N/μ  ·  Total T = (N + 1)/μ", 1),
      eq("N = λT  ⇒  μT = λT + 1", 2),
      eq("T = 1/(μ − λ)  ·  N = ρ/(1 − ρ)", 2),
      row("Só em espera · N<sub>w</sub> = λT<sub>w</sub> = N − ρ.", 3),
    ],
    [
      "As chegadas de Poisson veem, em média, a mesma ocupação que uma fotografia tirada ao acaso. E o serviço exponencial não tem memória. Mesmo que o pacote em transmissão já esteja a sair há algum tempo, falta em média um serviço inteiro. Estas duas propriedades permitem calcular o atraso.",
      "Se tens N pacotes à frente em média, esperas N vezes a duração média do serviço. O índice w vem de waiting, espera. Acrescenta o teu próprio serviço para obter a permanência total.",
      "Multiplica o tempo total por mi e substitui N pela lei de Little. Passa lambda vezes T para a esquerda. Fica T vezes a diferença entre as taxas igual a um. Multiplica T por lambda para recuperar N.",
      "Na zona de espera excluis quem está em serviço. Há um pacote a ser servido durante a fração ró do tempo, por isso subtrais ró.",
    ],
  ),
  q(
    "O que acontece perto do limite?",
    [
      row(
        "M/M/1 · μ = 100 pacotes/s. Compara 80, 90 e 95 chegadas por segundo.",
      ),
      fig(
        400,
        "O atraso cresce depressa quando a taxa de chegada se aproxima de cem pacotes por segundo.",
        arrow(150, 337, 1595, 337),
        arrow(150, 337, 150, 12),
        txt(82, 40, "ms", "ink", 40),
        ...[0, 50, 80, 90, 95, 100].map((n) =>
          txt(150 + 14 * n, 375, String(n), "ink", 36),
        ),
        line(1550, 20, 1550, 330, "red", 3, true),
        at(
          1,
          path(
            Array.from(
              { length: 96 },
              (_, n) =>
                (n ? "L" : "M") +
                (150 + 14 * n) +
                " " +
                (337 - 1500 / (100 - n)),
            ).join(" "),
            "blue",
            6,
          ),
          ...[80, 90, 95].map((n) => {
            const x = 150 + 14 * n,
              y = 337 - 1500 / (100 - n);
            return (
              dot(x, y, 10) +
              txt(
                x - 30,
                Math.max(32, y - 28),
                1000 / (100 - n) + " ms",
                "blue",
                40,
                "end",
              )
            );
          }),
          txt(530, 115, "chegadas por segundo →", "muted", 40),
        ),
      ),
      row("Metade da folga entre μ e λ, dobro do atraso médio.", 2),
    ],
    [
      "A saída consegue servir cem pacotes por segundo. Com oitenta chegadas já trabalha grande parte do tempo. Se subires primeiro para noventa e depois para noventa e cinco, achas que o segundo aumento, sendo menor, causa menos estragos? Calcula o tempo total para cada uma das três cargas.",
      "As diferenças entre as taxas são vinte, dez e cinco pacotes por segundo. Inverte cada valor para obter segundos. Passas de cinquenta para cem e depois para duzentos milissegundos. Os últimos cinco pacotes por segundo aumentaram mais o atraso do que os dez anteriores.",
      "Cada vez que reduzes a folga a metade, duplicas o atraso. À direita, a linha vermelha marca a capacidade. Aos cem já não há média finita neste modelo ilimitado.",
    ],
  ),
  q(
    "Dimensiona a porta de saída",
    [
      row(
        "M/M/1 · 8 entradas de 150 kbit/s, média de 500 octetos.<br>Para ρ = 0,75, calcula C, T e N<sub>w</sub>.",
      ),
      eq("C = 8 × 150 / 0,75 = 1 600 kbit/s", 1),
      eq("λ = 300 pacotes/s  ·  μ = 400 pacotes/s", 2),
      eq("T = 1/100 s = 10 ms  ·  T<sub>w</sub> = 7,5 ms", 3),
      eq("N<sub>w</sub> = 300 × 0,0075 = 2,25 pacotes", 3),
    ],
    [
      "Todo o tráfego destas oito entradas segue para a mesma saída. Primeiro procura a capacidade necessária em bits por segundo. Depois muda de unidade para calcular o atraso e o número de pacotes que esperam. Consegues prever se a capacidade procurada deve ficar acima ou abaixo do tráfego agregado?",
      "Oito vezes cento e cinquenta dá mil e duzentos quilobits por segundo. Isso representa três quartos da capacidade. Divide por zero vírgula setenta e cinco para recuperar o total.",
      "Quinhentos octetos são quatro quilobits. Divide os dois débitos pelo mesmo comprimento. As taxas ficam em pacotes por segundo, trezentos a chegar e quatrocentos de capacidade.",
      "A diferença dá cem. Inverte e obténs dez milissegundos. Tira dois e meio pelo serviço e aplica Little só à espera. Se respondeste três pacotes, incluíste o que está a sair.",
    ],
  ),
  q(
    "Mesma utilização, mesmo atraso?",
    [
      row(
        "M/M/1 · duplica tráfego e capacidade ou reduz a metade o tamanho dos pacotes. O que muda em N e T?",
      ),
      table(
        [
          ["Cenário", "λ e μ em pacotes/s", "N", "T"],
          ["Inicial · 4 000 bits por pacote", "300 e 400", "3", "10 ms"],
          ["Duplica tráfego e capacidade", "600 e 800", "3", "5 ms"],
          ["Metade dos bits por pacote¹", "600 e 800", "3", "5 ms"],
          ["Metade dos bits por pacote²", "300 e 800", "0,6", "2 ms"],
        ],
        [0, 0, 1, 2, 3],
      ),
      row("¹ Mantém bit/s à entrada.   ² Mantém pacotes/s à entrada."),
    ],
    [
      "A saída tem uma capacidade de um vírgula seis megabits por segundo. Recebe trezentos pacotes por segundo, com quatro mil bits em média. Primeiro duplica ambos os débitos, mantendo o comprimento médio. Nos outros dois só encurtas os pacotes, mas tens de escolher o que fica constante. Tenta prever em quais a ocupação média do sistema muda.",
      "Se ambas as taxas duplicam, o quociente continua em três quartos. Há os mesmos três pacotes em média. A diferença entre taxas duplica e o tempo passa para metade.",
      "Se cada pacote traz metade dos bits, precisas do dobro dos pacotes para manter o mesmo débito em bits por segundo. A saída também serve o dobro. Para os mesmos três pacotes em média, guardas metade dos bits se os lugares se ajustarem ao tamanho. Mas tens o dobro dos cabeçalhos por segundo para processar e, se forem de tamanho fixo, ocupam o dobro da fração de cada pacote.",
      "Se manténs o número de chegadas por segundo, só a taxa de serviço duplica. A diferença sobe para quinhentos pacotes por segundo. Dois milissegundos de permanência a trezentas chegadas por segundo dão zero vírgula seis pacotes.",
    ],
  ),
  q(
    "Juntar duas saídas ou separá-las?",
    [
      row(
        "Dois fluxos de Poisson independentes, 60 pacotes/s cada. Comprimentos exponenciais de média 8 000 bits.",
      ),
      fig(
        285,
        "Duas linhas dedicadas de 800 quilobits por segundo ou uma linha partilhada com o dobro da capacidade.",
        ...[0, 1].map(
          (i) =>
            txt(55, 58 + i * 156, ["A", "B"][i]) +
            arrow(105, 58 + i * 156, 300, 58 + i * 156, "blue") +
            box(310, 16 + i * 156, 350, 84) +
            txt(485, 58 + i * 156, "800 kbit/s", "blue", 42),
        ),
        line(815, 10, 815, 268, "muted", 3, true),
        ...[0, 1].map(
          (i) =>
            txt(915, 58 + i * 156, ["A", "B"][i]) +
            arrow(970, 58 + i * 156, 1180, 136, "green"),
        ),
        box(1195, 94, 435, 84, "green"),
        txt(1412, 136, "1 600 kbit/s", "green", 42),
      ),
      eq("Separadas · T = 1/(100 − 60) s = 25 ms", 1),
      eq("Juntas · T = 1/(200 − 120) s = 12,5 ms", 2),
    ],
    [
      "Tens o mesmo orçamento de bits por segundo nos dois desenhos. À esquerda cada fluxo tem uma saída reservada. À direita os pacotes formam uma só fila pela ordem de chegada. Qual dá menor atraso médio? Em ambos os casos podes usar M/M/1 porque a soma destes fluxos independentes também é de Poisson.",
      "Em cada linha dedicada cabem cem pacotes por segundo. Desconta sessenta e inverte a diferença. Obterias a mesma taxa individual se dividisses idealmente a capacidade total em duas bandas de frequência ou em turnos iguais muito curtos.",
      "Na saída comum, qualquer pacote pode usar a velocidade toda enquanto é servido. A ocupação relativa mantém-se nos sessenta por cento. O atraso cai para metade. Esta partilha consoante a procura chama-se multiplexagem estatística.",
    ],
  ),
  escolha(
    "A segunda fila é mais rápida?",
    "Duas filas M/M/1. Na primeira, λ = 80 e μ = 100 pacotes/s. Na segunda, λ = 160 e μ = 200 pacotes/s. Como mudam N e T, incluindo o serviço, da primeira para a segunda?",
    [
      "N duplica · T igual",
      "N igual · T igual",
      "N a metade · T a metade",
      "N igual · T a metade",
    ],
    "D",
    "ρ = 0,8 nas duas filas. N = 0,8 / 0,2 = 4.",
    [
      "Tira duas fotografias mentais destas filas. Quero comparar o número médio de pacotes que vês no sistema e o tempo médio passado lá dentro. Faz uma previsão e escolhe a combinação que a representa.",
      "Em cada sistema a taxa de chegadas é oitenta por cento da taxa de serviço. A expressão do número médio depende apenas dessa fração. Em ambos os casos encontramos quatro pacotes em média, contando o que está a sair.",
      "Pela lei de Little, divido quatro por oitenta ou quatro por cento e sessenta. Obtenho cinquenta e vinte e cinco milissegundos. A segunda fila parece igual numa fotografia, mas os pacotes passam por ela ao dobro do ritmo. A opção B esquece essa diferença.",
    ],
  ),
  s(
    "Quando a sala enche",
    [
      row(
        "M/M/1/B · B é a capacidade total, incluindo o pacote em transmissão. Uma chegada ao estado B perde-se.",
      ),
      fig(
        270,
        "Três lugares de espera e um em serviço formam uma capacidade total de quatro.",
        arrow(60, 125, 330, 125, "red"),
        txt(184, 75, "chegada", "red", 42),
        ...[0, 1, 2, 3].map(
          (i) =>
            box(370 + 285 * i, 75, 240, 100, i === 3 ? "blue" : "orange") +
            txt(490 + 285 * i, 125, String(4 - i)),
        ),
        txt(775, 224, "3 em espera", "orange", 42),
        txt(1345, 224, "1 em serviço", "blue", 42),
        arrow(1480, 125, 1620, 125),
      ),
      eq("P(perda) = P(B) = ρ<sup>B</sup> / (1 + ρ + … + ρ<sup>B</sup>)", 1),
      row("Exemplo com B = 4 · estados 0, 1, 2, 3 e 4.", 1),
    ],
    [
      "Há quatro lugares, ou buffers. Um pacote sai e três esperam. Quem chegar agora fica de fora. Se fossem quatro lugares só de espera, a capacidade total seria cinco. E com os quatro da figura mas serviço fixo de dois milissegundos? Em M/D/1/4 o último admitido esperaria no máximo três serviços, seis milissegundos.",
      "Voltando ao serviço exponencial, começa com peso um no vazio e multiplica por ró a cada passo. Para mais de dois pacotes, por exemplo, soma os pesos de três e quatro e divide pela soma de todos. Para a perda, usa só o peso de quatro no numerador. As chegadas de Poisson veem a casa cheia na mesma fração de tempo em que ela está cheia.",
    ],
  ),
  q(
    "Dez lugares e carga igual a um",
    [
      row("M/M/1/10 · λ = μ = 110 pacotes/s. Qual é a perda?"),
      fig(
        220,
        "Onze estados têm o mesmo peso quando as taxas de chegada e serviço são iguais.",
        at(
          1,
          ...Array.from(
            { length: 11 },
            (_, n) =>
              box(44 + 145 * n, 25, 130, 100, n === 10 ? "red" : "blue") +
              txt(109 + 145 * n, 75, "1", n === 10 ? "red" : "blue") +
              txt(109 + 145 * n, 168, String(n), "muted", 40),
          ),
        ),
      ),
      eq("P(10) = 1/11 ≈ 9,09 %", 1),
      eq("Taxa admitida = 110 × (10/11) = 100/s", 2),
      row("N = 5 pacotes  ·  T = 5/100 s = 50 ms.", 3),
    ],
    [
      "O tráfego oferecido iguala a capacidade. No modelo sem limite já não conseguirias calcular um atraso médio finito. Aqui há dez lugares e pode haver perdas. Quantos estados consegues enumerar? Conta também a possibilidade de não estar lá ninguém.",
      "Ró vale um. Todas as potências de um valem um, portanto todos os estados têm o mesmo peso. De zero a dez há onze estados. Só o último rejeita chegadas. Perdes um em onze. Se pedirem uma perda de um por cento ou menos, precisas de cem estados, portanto noventa e nove lugares. Para ficar abaixo de um por cento precisas de mais um lugar.",
      "Em média perdem-se dez dos cento e dez pacotes oferecidos por segundo. Entram cem. A linha até fica inativa um onze avos do tempo, apesar da carga oferecida.",
      "Com estados igualmente prováveis, a média fica a meio, nos cinco pacotes. Para calcular a permanência dos aceites, usa em Little os cem que entram por segundo. Os rejeitados nunca ocuparam um lugar.",
    ],
  ),
  q(
    "Perder menos de 1 %",
    [
      row("M/M/1/B · Qual é o menor B para ρ = 0,75? E para ρ = 1,25?"),
      eq("Se ρ ≠ 1, P(B) = (1 − ρ)ρ<sup>B</sup> / (1 − ρ<sup>B+1</sup>)", 1),
      table(
        [
          ["Carga", "B = 11", "B = 12", "B muito grande"],
          ["0,75", "1,090 %", "0,811 %", "Tende para 0 %"],
          ["1,25", "21,476 %", "21,163 %", "Tende para 20 %"],
        ],
        [2, 2, 3],
      ),
      row("Com sobrecarga contínua, aumentar a memória não chega.", 3),
    ],
    [
      "Tens de garantir uma perda inferior a um por cento. Começa por descobrir o menor número de lugares quando a carga é de três quartos. Se a carga subir para um e um quarto, haverá sempre uma memória suficientemente grande para cumprir o objetivo?",
      "Para somar os pesos mais depressa, multiplica a soma por ró e subtrai o resultado à soma original. Os termos interiores cancelam-se. Sobra um menos ró elevado a B mais um. Daí esta expressão. Com ró igual a um daria zero sobre zero, usa os pesos iguais.",
      "Experimenta capacidades inteiras. Onze ainda falha e doze já passa. Como a perda diminui à medida que acrescentas lugares, basta apresentar os dois valores vizinhos.",
      "Em sobrecarga, por cada cinco pacotes oferecidos só consegues servir quatro em média, mesmo sempre ocupado. A perda aproxima-se de um quinto. Para cumprir o objetivo tens de reduzir a carga ou aumentar a capacidade de serviço.",
    ],
  ),
  q(
    "Quanto dura uma rajada?",
    [
      row(
        "20 lugares livres · entram 120 e saem 100 pacotes/s.<br>Considera taxas contínuas e constantes.",
      ),
      fig(
        300,
        "A ocupação cresce linearmente vinte pacotes por segundo até atingir a capacidade ao fim de um segundo.",
        arrow(175, 235, 1560, 235),
        arrow(175, 235, 175, 15),
        txt(130, 53, "20", "ink", 40, "end"),
        txt(1610, 235, "s"),
        line(175, 55, 1520, 55, "red", 3, true),
        at(
          1,
          path("M175 235 L1075 55 L1520 55", "blue", 6),
          txt(650, 86, "+20 pacotes/s", "blue", 40),
          line(1075, 55, 1075, 235, "blue", 3, true),
          txt(1075, 269, "1", "blue", 40),
          txt(1320, 116, "perdas", "red", 40),
        ),
      ),
      eq("Até encher · 20/(120 − 100) = 1 s", 1),
      eq("Até encher · 120 × 1 = 120 pacotes admitidos", 2),
    ],
    [
      "Uma rajada é um período curto de tráfego intenso. Usa aqui uma aproximação contínua, como água que entra e sai de um depósito. A entrada excede o serviço durante a rajada. Quanto tempo pode durar até encher o espaço disponível? E quantos pacotes terão entrado nesse intervalo?",
      "Em cada segundo entram cento e vinte e saem cem. A memória acumula a diferença, vinte pacotes por segundo. Com vinte lugares livres, ao fim de um segundo atinge o limite. Se a rajada continuar, o excesso perde-se.",
      "Entraram cento e vinte pacotes. Cem saíram e vinte ficaram. Se te derem instantes de chegada e partida, desenha os eventos. A ordem nos empates pode contar.",
    ],
  ),
  s(
    "Porque pesam tanto os longos?",
    [
      row("X é o tempo de serviço. E se chegares a meio?"),
      fig(
        340,
        "O serviço que resta decresce de um até zero no primeiro pacote e de três até zero no segundo. A área cresce com o quadrado da duração.",
        arrow(160, 280, 1580, 280),
        arrow(160, 280, 160, 14),
        txt(100, 50, "ms", "ink", 40),
        ...[0, 1, 2, 3, 4].map((t) =>
          txt(195 + t * 325, 316, t + " ms", "ink", 36),
        ),
        line(195, 204, 195, 280, "blue"),
        line(195, 204, 520, 280, "blue", 6),
        line(520, 52, 520, 280, "orange"),
        line(520, 52, 1495, 280, "orange", 6),
        at(
          1,
          txt(330, 151, "0,5 ms²", "blue", 42),
          txt(840, 238, "4,5 ms²", "orange", 42),
        ),
      ),
      eq("Área por pacote = X × X / 2", 1),
      row("Triplicar a duração multiplica a área por nove.", 2),
    ],
    [
      "Esquece por um momento quem está à espera e olha só para o serviço em curso. Ao começar a transmissão de um pacote de três milissegundos, faltam três. Um milissegundo depois, faltam dois. No fim, zero. No gráfico, a altura é o tempo que falta. Compara os dois triângulos.",
      "Cada triângulo mede quanto tempo restante se acumula ao longo da transmissão. A base é a duração do serviço e a altura inicial também. Multiplica as duas e divide por dois. Para um milissegundo dá meio milissegundo quadrado. Para três dá quatro e meio.",
      "É mais provável apanhares um pacote longo a meio e, quando o apanhas, ainda esperas mais. Este duplo efeito explica por que precisamos da média dos quadrados das durações para prever a espera.",
    ],
  ),
  s(
    "Serviços de duração variável",
    [
      row(
        "M/G/1 · chegadas de Poisson, serviço por ordem, durações independentes com a mesma distribuição e independentes das chegadas. ρ &lt; 1.",
      ),
      row("E[X] é a média de X. E[X²] é a média dos quadrados.", 1),
      eq("ρ = λ E[X]  ·  R = λ E[X²] / 2", 1),
      eq("T<sub>w</sub> = R + λT<sub>w</sub> E[X]", 2),
      eq("T<sub>w</sub> = λ E[X²] / (2 × (1 − ρ))", 3),
    ],
    [
      "A fórmula de Pollaczek e Khinchine permite calcular a espera média mesmo quando a duração do serviço não é exponencial. Mantemos a ordem de chegada, um servidor e espaço ilimitado. Para ter espera média finita também precisamos de uma média finita dos quadrados das durações.",
      "Lê E como média. Multiplica a área média dos triângulos pelo número de serviços por segundo. Obténs R, o tempo restante médio que uma chegada encontra, contando zero quando o servidor está livre.",
      "Além desse resto, há os pacotes que esperam à tua frente. Pela lei de Little o número médio deles é lambda vezes a espera média. Cada um custa mais um serviço médio.",
      "O último termo é ró vezes a espera. Passa-o para a esquerda e divide por um menos ró. O resultado é só espera. Para calcular a permanência, soma a duração média do teu próprio serviço.",
    ],
  ),
  q(
    "E se forem todos do mesmo tamanho?",
    [
      row(
        "150 pacotes/s · serviço médio de 4 ms.<br>O que muda ao fixar durações e depois intervalos?",
      ),
      eq("ρ = 150 × 0,004 = 0,6", 1),
      table(
        [
          ["Modelo", "E[X²]", "Espera média", "Tempo total"],
          ["M/M/1", "2 × 4² = 32 ms²", "6 ms", "10 ms"],
          ["M/D/1", "4² = 16 ms²", "3 ms", "7 ms"],
          ["D/D/1", "16 ms²", "0 ms", "4 ms"],
        ],
        [1, 1, 2, 3],
      ),
    ],
    [
      "A saída trabalha sessenta por cento do tempo em todos os casos. Começa com as chegadas aleatórias e compara os dois tipos de serviço. Quando passas a pacotes todos iguais, será que a espera desaparece? Faz a conta numa só unidade, por exemplo em milissegundos.",
      "Para a distribuição exponencial, a média dos quadrados é duas vezes o quadrado da média. Usa zero vírgula quinze chegadas por milissegundo. Multiplica por trinta e dois e divide por duas vezes zero vírgula quatro. Obténs seis milissegundos de espera.",
      "Se todos demoram quatro, o quadrado vale sempre dezasseis. A espera cai para metade. O total passa de dez para sete, porque o serviço continua a durar quatro.",
      "Com seis vírgula sessenta e sete milissegundos entre chegadas, ninguém espera. Por Little, há zero vírgula seis pacotes no sistema em média. E se três fontes enviarem ao mesmo tempo de vinte em vinte milissegundos? Tens os mesmos cento e cinquenta pacotes por segundo. Mas em cada grupo esperam zero, quatro e oito milissegundos. A espera média passa a quatro.",
    ],
  ),
  pausa(
    "Que taxa entra na conta?",
    [
      row(
        "M/M/1/2 · chegam 60 pacotes/s e o servidor consegue tratar 120 pacotes/s. Cabem dois pacotes, incluindo o que está em serviço.",
      ),
      row("Quanto tempo passa no sistema, em média, um pacote aceite?"),
      row("ρ = ½ · pesos 1, ½, ¼ · P(0), P(1), P(2) = 4/7, 2/7, 1/7", 1),
      row("N = 1 × 2/7 + 2 × 1/7 = 4/7 · entram 60 × 6/7 por segundo", 2),
      eq("T = (4/7) / (360/7) s ≈ 11,11 ms", 3),
    ],
    [
      "Atenção à última palavra. Estou a escolher um pacote aceite e a medir o tempo desde a entrada até à saída. Tenta resolver sem consultar a expressão da fila infinita. Se usares a lei de Little, escreve as unidades do numerador e do denominador.",
      "Há três estados. Com intensidade de tráfego de um meio, os pesos são um, metade e um quarto. Para evitar frações, multiplico todos por quatro e depois divido pela soma, que é sete. As chegadas de Poisson encontram o sistema cheio uma vez em cada sete, em média.",
      "Para calcular o número médio de pacotes, pondero cada estado pela sua probabilidade. Para contar quantos entram por segundo, desconto as perdas. A taxa oferecida era sessenta, a admitida é trezentos e sessenta a dividir por sete.",
      "Agora sim, aplico Little. Os setes cancelam e sobra um nonagésimo de segundo. São onze vírgula onze milissegundos, já com o serviço. Dividir por sessenta incluiria no denominador pacotes que nunca chegaram a entrar.",
    ],
  ),
  q(
    "Mistura voz com ficheiros",
    [
      row("Dois fluxos de Poisson · 2 Mbit/s. Espera média?"),
      table([
        ["Fluxo", "Taxa", "Tamanho fixo"],
        ["Voz", "300 pacotes/s", "125 octetos"],
        ["Ficheiros", "100 pacotes/s", "1 125 octetos"],
      ]),
      eq("E[X] = 0,75 × 0,5 + 0,25 × 4,5 = 1,5 ms", 1),
      eq("E[X²] = 0,75 × 0,5² + 0,25 × 4,5² = 5,25 ms²", 2),
      eq("T<sub>w</sub> = 0,4 × 5,25 / (2 × 0,4) = 2,625 ms", 3),
    ],
    [
      "Os fluxos são independentes e o serviço segue a ordem de chegada. Cada fonte gera pacotes de tamanho fixo, mas na saída tanto pode aparecer um pequeno como um grande. Qual é a distribuição de serviço da mistura? Antes de fazer contas, decide se deves dar o mesmo peso às duas linhas da tabela. Não há prioridade para a voz.",
      "Dos quatrocentos pacotes por segundo, três quartos são de voz. A dois mil bits por milissegundo, mil bits demoram meio milissegundo e nove mil demoram quatro e meio. A média ponderada é um e meio.",
      "Agora eleva cada duração ao quadrado antes de ponderar. Obténs cinco vírgula vinte e cinco milissegundos quadrados. O quadrado da média daria só dois vírgula vinte e cinco.",
      "Chegam quatro décimos de pacote por milissegundo. A carga é zero vírgula seis. Aplicando a fórmula de M/G/1, a espera média é dois vírgula seis dois cinco milissegundos. Para o total somarias um e meio.",
    ],
  ),
  q(
    "Duas filas em série",
    [
      row(
        "8 000 bits por pacote · A a 2 Mbit/s, B a 8 Mbit/s.<br>Sem outro tráfego, quanto se espera em B?",
      ),
      fig(
        300,
        "A transmite de quatro em quatro milissegundos quando ocupada. B termina cada pacote antes de chegar o seguinte.",
        txt(118, 49, "A"),
        txt(118, 146, "B"),
        ...[0, 1].map(
          (i) =>
            box(200 + 528 * i, 10, 528, 78) +
            txt(464 + 528 * i, 49, "4 ms", "blue", 40),
        ),
        at(
          1,
          ...[0, 1].map(
            (i) =>
              box(728 + 528 * i, 107, 132, 78, "green") +
              txt(794 + 528 * i, 146, "1 ms", "green", 38),
          ),
        ),
        timeAxis(225, 10, "ms"),
      ),
      eq("B · espera = 0 ms  ·  total = 1 ms", 1),
      row("A saída de A impõe um intervalo mínimo entre chegadas.", 2),
    ],
    [
      "Os dois routers recebem o pacote completo antes de o transmitir. O tempo de propagação entre ambos é constante e vamos omiti-lo do desenho. Mesmo que A tenha uma fila enorme, será que B chega a acumular pacotes? Procura a menor separação possível entre duas partidas de A.",
      "A leva quatro milissegundos por pacote. Ainda que trabalhe sem parar, B nunca recebe dois pacotes separados por menos de quatro milissegundos. B só precisa de um. Com a fila inicialmente vazia, a espera é zero, mas o atraso na saída é um milissegundo.",
      "As chegadas a B não são de Poisson, porque há um intervalo mínimo. E com tamanhos variáveis o mesmo pacote pode ser longo nas duas ligações. Tratar filas sucessivas como independentes exige justificação, sobretudo quando quase não há mistura de fluxos.",
    ],
  ),
  q(
    "Quanto tempo dentro da rede?",
    [
      row(
        "Rede de Jackson · entradas de Poisson, serviços<br>exponenciais independentes. Taxas em pacotes/s.",
      ),
      fig(
        197,
        "Entram sessenta em A e vinte em B. De A, metade sai e metade segue para B.",
        txt(70, 130, "60"),
        arrow(120, 130, 320, 130, "blue"),
        box(330, 80, 330, 100),
        txt(495, 130, "A · μ = 100", "blue", 44),
        arrow(670, 130, 1080, 130, "blue"),
        txt(875, 91, "50 %", "blue", 40),
        arrow(495, 77, 705, 25, "muted"),
        txt(800, 27, "sai", "muted", 38),
        box(1090, 80, 330, 100),
        txt(1255, 130, "B · μ = 75", "blue", 44),
        arrow(1430, 130, 1620, 130, "muted"),
        txt(1080, 26, "20", "green", 40),
        arrow(1130, 26, 1255, 76, "green"),
      ),
      eq("λ<sub>A</sub> = 60  ·  λ<sub>B</sub> = 20 + 0,5 × 60 = 50", 1),
      eq("N = 60/(100 − 60) + 50/(75 − 50) = 3,5", 2),
      eq("T = 3,5 / (60 + 20) s = 43,75 ms", 3),
    ],
    [
      "Queres a permanência média desde que um pacote entra nesta rede até sair. Os fluxos externos são independentes. À saída de A, cada pacote tem uma hipótese em duas de seguir para B, independentemente dos anteriores. Nestas condições de uma rede de Jackson aberta e estável podes calcular a ocupação de cada nó como numa M/M/1. Ignora a propagação.",
      "A recebe sessenta pacotes por segundo. Trinta seguem para B, onde se juntam a vinte vindos de fora. Confirma que em cada nó a taxa de chegada é inferior à de serviço.",
      "Para cada saída multiplica a taxa de chegada pelo atraso médio. A tem um pacote e meio em média e B tem dois. Dentro da rede estão três e meio.",
      "Agora aplica Little à rede inteira. Atravessam a fronteira de entrada oitenta pacotes por segundo. Somar sessenta e cinquenta contaria duas vezes quem visita os dois nós. O resultado é quarenta e três vírgula setenta e cinco milissegundos.",
    ],
  ),
];
