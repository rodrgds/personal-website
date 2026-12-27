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

function peers(height: number) {
  return [
    txt(340, 32, "Emissor"),
    txt(1340, 32, "Recetor"),
    arrow(340, 76, 340, height - 15, "muted", 3),
    arrow(1340, 76, 1340, height - 15, "muted", 3),
  ].join("");
}

function slots(
  start: number,
  y: number,
  width: number,
  colour: "blue" | "green",
) {
  return Array.from({ length: width }, (_, i) =>
    [
      box(300 + i * 180, y, 165, 84, colour),
      txt(382 + i * 180, y + 43, String((start + i) % 8), colour),
    ].join(""),
  ).join("");
}

export default [
  s(
    "Como sabes que chegou?",
    [
      row("ARQ · Automatic Repeat reQuest · repetição automática"),
      fig(
        380,
        "Uma trama de informação vai para a direita e a confirmação regressa. O tempo cresce para baixo.",
        peers(380),
        arrow(340, 105, 1340, 191, "blue"),
        txt(840, 95, "I(0) · informação", "blue"),
        at(
          1,
          arrow(1340, 217, 340, 315, "green"),
          txt(840, 326, "RR(1) · espero a 1", "green"),
        ),
      ),
      eq("!I(0).?RR(1)", 2),
    ],
    [
      "Tu envias um pedaço de um ficheiro. Do outro lado conseguem detetar que chegou estragado e deitá-lo fora. Mas como é que tu sabes se tens de o enviar outra vez? É esse o problema que a repetição automática, ou ARQ, resolve. Lê o desenho de cima para baixo. A seta azul sai de ti com uma trama de informação, a I, numerada com zero.",
      "Se tudo correr bem, volta uma confirmação, em inglês acknowledgement, ou ACK. Aqui chama-se RR, de Receiver Ready. O um diz qual é a próxima trama esperada. Portanto, já receberam a zero.",
      "Agora lê só o lado do emissor. Exclamação significa envio, o ponto significa a seguir e a interrogação significa receção. A mesma conversa, vista do outro lado, seria receber I zero e enviar RR um.",
    ],
  ),
  q(
    "O silêncio prova uma perda?",
    [
      row("Stop and Wait · envia uma trama e espera pela resposta."),
      fig(
        475,
        "Perde-se a resposta à primeira cópia. A segunda cópia recebe a mesma confirmação.",
        peers(475),
        arrow(340, 88, 1340, 155, "blue"),
        txt(840, 73, "I(0)", "blue"),
        arrow(1340, 165, 840, 207, "red"),
        txt(801, 204, "×", "red", 64),
        txt(1090, 237, "RR(1)", "red", 42),
        at(
          1,
          txt(310, 267, "prazo expirou", "red", 40, "end"),
          arrow(340, 270, 1340, 337, "blue"),
          txt(730, 262, "I(0)", "blue"),
          txt(1370, 332, "duplicado", "muted", 40, "start"),
        ),
        at(
          2,
          arrow(1340, 350, 340, 421, "green"),
          txt(840, 438, "RR(1)", "green"),
        ),
      ),
      row("Uma entrega à aplicação, duas confirmações.", 2),
    ],
    [
      "Em Stop and Wait só podes ter uma trama por confirmar. Ao enviá-la, armas um temporizador, uma espécie de despertador. Nesta história o recetor entregou os dados à aplicação e a resposta perdeu-se a meio. Tapa a coluna da direita. Que diferença vês, do teu lado, entre isto e perder a própria trama de dados?",
      "Nenhuma. Quando acaba o prazo, o timeout, repetes a mesma I zero. O recetor já esperava um. Reconhece a cópia e evita escrever duas vezes o mesmo pedaço do ficheiro.",
      "Tem de voltar a confirmar. Quando recebes RR um, podes enviar a um. E se te chegar outro RR um? Não confirma a um. Continuas à espera de RR zero e, se o prazo acabar, repetes a um. Basta um bit para alternar entre zero e um se o canal preservar a ordem.",
    ],
  ),
  s(
    "Laboratório 1 · uma sessão",
    [
      row("Tramas I de informação, S de supervisão e U sem numeração."),
      table(
        [
          ["Operação", "Emissor → recetor", "Recetor → emissor"],
          ["Abrir", "SET", "UA"],
          ["Transferir", "I(0), depois I(1)…", "RR(1), depois RR(0)…"],
          ["Fechar", "DISC", "DISC"],
          ["Confirmar o fecho", "UA", ""],
        ],
        [0, 1, 2, 3, 3],
      ),
      row("I, SET e DISC têm temporizador e limite de repetições.", 3),
    ],
    [
      "Imagina que estás a programar a cópia de uma fotografia entre dois computadores ligados por um cabo série. A aplicação quer abrir, enviar e fechar. Os nomes que começam por dois eles são funções da camada de ligação no laboratório. Tx indica quem envia e Rx quem recebe. Usamos tramas I para os dados, S para os supervisionar e U para abrir e fechar sem usar números. Lê primeiro a coluna do meio.",
      "Para abrir, llOpenTx envia SET, de setup, e llOpenRx responde com UA, uma confirmação sem número, Unnumbered Acknowledgement.",
      "Durante a transferência, llSend e llReceive trocam tramas I e respostas de supervisão, como RR. Até os pacotes da aplicação que descrevem o ficheiro viajam dentro de tramas I.",
      "No fecho, llCloseTx pede a desconexão com DISC. llCloseRx responde com outro DISC e o primeiro lado termina com UA. Um comando sem resposta válida pode repetir-se até ao limite configurado. Depois, a aplicação precisa de saber que a operação falhou.",
    ],
  ),
  q(
    "Que resposta dás no laboratório?",
    [
      row(
        "Esperas I(1). Decide o que fazer com cabeçalho inválido, dados inválidos em I(1) ou I(0), e I(1) válida.",
      ),
      table(
        [
          ["Trama que chegou", "Ação", "Resposta"],
          ["Cabeçalho inválido", "Ignorar", "Nenhuma"],
          ["I(1), dados inválidos", "Pedir repetição", "REJ(1)"],
          ["I(0), dados inválidos", "Descartar duplicado", "RR(1)"],
          ["I(1), tudo válido", "Entregar uma vez", "RR(0)"],
        ],
        [0, 1, 2, 3, 4],
      ),
    ],
    [
      "Voltemos ao instante em que acabaste de aceitar a zero. Cada linha é uma hipótese diferente para a próxima chegada. Há dois campos de verificação, chamados BCC, de Block Check Character. Um protege o cabeçalho e outro os dados. Decide em quais destas situações podes confiar no número da trama.",
      "Se o cabeçalho falhou, até o tipo de trama pode estar errado. Ficas em silêncio. O temporizador do outro lado permite recuperar.",
      "Com cabeçalho válido reconheces a um que te falta. Se os dados falham, REJ, de Reject, pede já a um, poupando a espera pelo timeout.",
      "Se leste zero, essa já foi entregue. Mesmo com os dados estragados podes reafirmar que continuas à espera da um.",
      "Se a um vem perfeita, entregas os dados e voltas ao zero. Em todas as respostas o número diz o que falta a seguir.",
    ],
  ),
  s(
    "O custo de esperar",
    [
      row("Trama de L bits, canal de C bit/s. Resposta imediata."),
      fig(
        280,
        "Duração de um ciclo de Stop and Wait, vista pelo emissor.",
        ...["transmissão", "ida", "resposta", "volta"].map((label, i) => {
          const x = [50, 530, 950, 1210][i],
            w = [480, 420, 260, 420][i];
          return (
            box(x, 85, w, 96, i === 0 ? "blue" : i === 2 ? "green" : "muted") +
            txt(x + w / 2, 44, label) +
            txt(x + w / 2, 134, ["t = L/C", "p", "r", "p"][i])
          );
        }),
        arrow(50, 223, 1630, 223),
        txt(840, 257, "tempo", "muted", 38),
      ),
      eq("Ciclo = t + 2p + r", 1),
      eq("Eficiência S = t / (t + 2p + r)", 2),
    ],
    [
      "Mudamos de notação para acompanhar os enunciados. O p minúsculo vai medir tempo de propagação, em vez de uma probabilidade. Segue o último bit. Durante t segundos ocupas a saída a transmitir a trama. O último bit ainda tem de se propagar até ao recetor, o que demora p segundos. Só então pode começar a resposta. Chamo r ao tempo de transmissão dessa resposta. O último bit dela ainda tem o caminho de volta.",
      "A soma dá o intervalo entre dois inícios de transmissão, se houver sempre dados, sem erros, sem processamento e com propagação igual nos dois sentidos. Desprezar o comprimento da resposta elimina o r. A viagem de volta continua lá.",
      "A eficiência S mede a fração desse intervalo usada a enviar tramas novas com sucesso. Aqui contamos todos os bits da trama. Para obter o débito só da aplicação ainda teríamos de descontar cabeçalhos e outros campos.",
    ],
  ),
  q(
    "Quanto rende um cabo de 200 km?",
    [
      row(
        "Stop and Wait sem erros · 250 octetos a 2 Mbit/s.<br>Propagação de 5 µs/km. RR de 10 octetos à mesma taxa.",
      ),
      eq("t = 2 000 / 2 000 000 s = 1 ms", 1),
      eq("p = 200 × 5 µs = 1 ms  ·  r = 0,04 ms", 2),
      eq("S = 1 / 3,04 ≈ 32,9 %", 3),
      row("Débito R = C × S ≈ 658 kbit/s.", 3),
    ],
    [
      "Consegues calcular a eficiência e o débito das tramas novas? Há três comprimentos aqui. Um mede o cabo, os outros dois medem mensagens. Antes de pegar na calculadora, decide qual deles entra na propagação. Desta vez deram o tamanho da resposta por uma razão.",
      "Cada octeto são oito bits. Multiplica duzentos e cinquenta por oito e divide os dois mil bits por dois milhões de bits por segundo. Ficas com um milésimo de segundo.",
      "O cabo custa mil microssegundos em cada sentido. Já os oitenta bits de confirmação custam quarenta microssegundos de transmissão.",
      "Em três vírgula zero quatro milissegundos consegues despachar dois mil bits novos. Dá quase seiscentos e cinquenta e oito mil bits por segundo. Se obtiveste um terço de eficiência, esqueceste o RR.",
    ],
  ),
  q(
    "Uma repetição chega?",
    [
      row(
        "Falhas independentes com probabilidade e = 0,2. RR fiável. Qual é a probabilidade de sucesso em até dois envios?",
      ),
      fig(
        320,
        "Árvore das duas tentativas possíveis com as probabilidades de cada resultado.",
        txt(115, 155, "Início"),
        line(205, 155, 490, 55, "green"),
        line(205, 155, 490, 245, "red"),
        txt(520, 55, "sucesso · 0,8", "green", 44, "start"),
        txt(520, 245, "falha · 0,2", "red", 44, "start"),
        at(
          1,
          line(770, 245, 1010, 145, "green"),
          line(770, 245, 1010, 285, "red"),
          txt(1030, 145, "0,2 × 0,8 = 0,16", "green", 44, "start"),
          txt(1030, 285, "0,2 × 0,2 = 0,04", "red", 44, "start"),
        ),
      ),
      eq("Sucesso em até 2 envios · 1 − 0,2² = 96 %", 1),
      row("Sem limite, em média 1/(1 − e) = 1,25 envios.", 2),
    ],
    [
      "Vinte por cento de erro significa que, em muitas tentativas, cerca de vinte em cada cem falham. Independência quer dizer que, depois de uma falha, a hipótese de falhar se mantém. Se puderes repetir uma única vez, qual é a probabilidade de acabares por entregar a trama?",
      "Em cem tramas esperamos oitenta sucessos à primeira e mais dezasseis à segunda. Multiplica ao longo de cada caminho e soma os caminhos que dão sucesso. Ou calcula a probabilidade de falhar todas e subtrai-a a um. Com três envios dá um menos zero vírgula dois ao cubo, ou noventa e nove vírgula dois por cento.",
      "Se insistires até conseguir, oitenta sucessos por cem envios dão em média um vírgula vinte e cinco envios por sucesso. Se cada falha consumir o mesmo ciclo que um sucesso, a eficiência de Stop and Wait passa a oitenta por cento da inicial. Um timeout mais longo muda essa conta.",
    ],
  ),
  escolha(
    "O recetor pede repetição?",
    "Usa-se CRC com gerador 1101. Uma trama válida sofre um erro apenas nos últimos cinco bits. Qual destas máscaras de erro passa despercebida ao CRC? Um 1 marca um bit trocado.",
    ["11011", "11101", "10111", "10011"],
    "C",
    "Após XOR com 11010 · 00001, 00111, 01101, 01001.",
    [
      "Antes de aumentar o número de tramas em trânsito, volta ao que acontece quando uma delas chega alterada. Imagina que o recetor decide apenas pelo resto do CRC. Todas as rajadas têm o mesmo comprimento. Escolhe uma máscara e mostra a divisão que a justifica.",
      "A palavra original já dava resto zero. Podemos testar só a máscara. O primeiro um está à esquerda em todas. Alinho o gerador com esse bit, acrescentando um zero à direita, e faço XOR. Agora procuro os restos parciais que ainda têm quatro algarismos a partir do primeiro um. Só esses permitem outro passo.",
      "Em C sobrou zero, um, um, zero, um. Os quatro últimos bits são o próprio gerador. Mais um XOR e dá zero. Em A e B já não há bits suficientes para outra divisão. Em D fica um, zero, zero, um, que ainda dá resto diferente de zero. Em C o recetor pode confirmar dados errados.",
    ],
  ),
  s(
    "A janela desliza",
    [
      row("Janela W = 4 · até quatro tramas por confirmar."),
      fig(
        340,
        "A janela começa em 6 e avança dois lugares ao chegar a confirmação zero.",
        txt(270, 67, "Antes", "ink", 44, "end"),
        slots(6, 25, 4, "blue"),
        txt(1050, 67, "todas enviadas", "blue", 44, "start"),
        at(
          1,
          arrow(382, 131, 742, 201, "green"),
          txt(800, 157, "RR(0) confirma 6 e 7", "green", 44, "start"),
          txt(270, 272, "Depois", "ink", 44, "end"),
          slots(0, 230, 4, "green"),
          txt(1050, 272, "cabem 2 e 3", "green", 44, "start"),
        ),
      ),
      row("Numeração módulo 8 · depois do 7 vem o 0."),
      row("O RR é cumulativo, cobre tudo em ordem até à lacuna.", 1),
    ],
    [
      "Enquanto a confirmação vem a caminho, podias estar a transmitir. A janela dá-te licença para avançar até certo ponto. Neste exemplo já enviaste seis, sete, zero e um. Os números dão a volta como as horas de um relógio com oito posições. É isso que significa módulo oito. Agora a janela está cheia.",
      "Chega RR zero. Risca as tramas seis e sete. A zero é a próxima esperada, por isso fica. A um também. Esta confirmação é cumulativa. Mesmo sem vermos RR sete, libertámos dois lugares para enviar a dois e a três. Se houver dados de volta, a confirmação pode ir à boleia, o chamado piggybacking. A trama leva o seu número e o próximo esperado no sentido inverso.",
    ],
  ),
  q(
    "Falta a trama 2. E agora?",
    [
      row(
        "Go-Back-N (GBN) · só aceita pela ordem de envio.<br>O recetor já entregou 0 e 1. Janela de envio de quatro.",
      ),
      eq("?I(3).!REJ(2).?I(4).?I(2)", 0),
      table(
        [
          ["Chega", "Ação do recetor", "Envia"],
          ["3", "Descarta, falta 2", "REJ(2)"],
          ["4", "Descarta, já pediu 2", "Nada"],
          ["2", "Entrega só 2", "RR(3)"],
        ],
        [1, 1, 1, 2],
      ),
      row("O emissor repete a partir da 2, incluindo 3 e 4.", 2),
    ],
    [
      "Olha agora do lado do recetor. Em Go-Back-N, ou GBN, a trama dois perdeu-se. A três, a quatro e a nova cópia da dois chegam sem erros. Que confirmação podes emitir imediatamente depois da dois? Tenta escrever o próximo evento, com o sinal certo, antes de veres a resposta.",
      "A três revela a lacuna. Nesta variante pedes a dois com REJ e descartas a três. A quatro também chega fora de ordem. Descartas essa também, sem repetir o pedido. Se nada revelasse a perda, o emissor poderia pedir o estado ao recetor quando o prazo expirasse.",
      "Agora entregas a dois. Escreve exclamação RR três. Ter visto a três e a quatro de passagem não te permite entregá-las. Ao receber REJ dois, o emissor volta atrás e repete a sequência pendente a partir daí.",
    ],
  ),
  q(
    "E se guardares as adiantadas?",
    [
      row(
        "Selective Repeat (SR) · a janela de receção vai de 2 a 5.<br>Chegam 3, 4 e por fim 2. O que entregas e quando?",
      ),
      fig(
        300,
        "O recetor guarda as tramas três e quatro e depois entrega as três tramas consecutivas.",
        slots(2, 12, 4, "blue"),
        txt(1060, 55, "espero 2", "blue", 44, "start"),
        at(
          1,
          box(480, 111, 345, 78, "orange"),
          txt(653, 150, "3 e 4", "orange"),
          txt(1060, 151, "SREJ(2)", "orange", 44, "start"),
        ),
        at(
          2,
          box(300, 205, 525, 78, "green"),
          txt(563, 244, "2, 3, 4", "green"),
          txt(1060, 245, "RR(5)", "green", 44, "start"),
        ),
      ),
      eq("Só é preciso repetir I(2).", 2),
    ],
    [
      "Repete mentalmente a experiência anterior com Selective Repeat, a repetição seletiva. Desta vez podes guardar tramas corretas adiantadas dentro da janela de receção. A aplicação continua a querer o ficheiro por ordem. O que lhe podes dar quando chega a quatro? E quando finalmente chega a dois?",
      "Até chegar a dois, guardas a três e a quatro em memória, sem entregar nenhuma. O pedido seletivo SREJ, de Selective Reject, identifica exatamente a trama que queres recuperar. Aqui usamos a variante com esse pedido e confirmações cumulativas.",
      "Ao receber a dois, já tens um bloco contínuo. Entregas dois, três e quatro por ordem e confirmas com RR cinco. Poupaste duas transmissões, à custa de memória e de controlar as posições ocupadas.",
    ],
  ),
  s(
    "Quantos números chegam?",
    [
      row("k bits dão M = 2<sup>k</sup> números. Perderam-se todos os RR."),
      fig(
        295,
        "Com oito números, duas janelas de quatro não se cruzam. Duas de cinco partilham números.",
        txt(265, 65, "W = 4", "ink", 44, "end"),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map(
          (i) =>
            box(300 + i * 159, 20, 145, 86, i < 4 ? "blue" : "green") +
            txt(372 + i * 159, 63, String(i)),
        ),
        at(
          1,
          txt(265, 194, "W = 5", "ink", 44, "end"),
          ...[0, 1, 2, 3, 4, 5, 6, 7].map(
            (i) =>
              box(
                300 + i * 159,
                149,
                145,
                86,
                i === 0 || i === 1 ? "red" : i < 5 ? "blue" : "green",
              ) + txt(372 + i * 159, 192, String(i)),
          ),
          txt(696, 268, "0 e 1 cabem nas duas janelas", "red", 39),
        ),
      ),
      eq("SR com janelas iguais · 2W ≤ M", 1),
      eq("GBN · W + 1 ≤ M", 2),
    ],
    [
      "Cada bit duplica o número de combinações. Com três bits tens oito. Em azul estão quatro tramas antigas, de zero a três, já entregues mas ainda por confirmar. Em verde estão as quatro que o recetor seletivo aceita agora. Se o emissor repetir a zero, consegues distingui-la de uma nova?",
      "Com quatro lugares sim. Com cinco, depois de receber zero a quatro, o recetor abre cinco, seis, sete, zero e um. Aceitaria uma repetição da zero como nova. Precisamos de espaço para duas janelas sem sobreposição. Daí o limite de metade dos números.",
      "Em Go-Back-N o recetor só aceita um número de cada vez. Reserva esse e sobram sete para o emissor. Usar os oito faria o recetor voltar ao zero demasiado cedo.",
    ],
  ),
  q(
    "Quando tens de parar?",
    [
      row(
        "Dois bits, janelas máximas, dados sempre disponíveis.<br>WA é esperar por confirmação. Não chegam mais RR.",
      ),
      eq("!I(0).!I(1).?RR(1)"),
      table(
        [
          ["Variante", "Pendentes após RR(1)", "Continuação"],
          ["SR · W = 2", "1", "!I(2).WA"],
          ["GBN · W = 3", "1", "!I(2).!I(3).WA"],
        ],
        [1, 1, 2],
      ),
      row("A trama 1 já saiu. Continua a ocupar um lugar.", 2),
    ],
    [
      "Estás no emissor. No exame podes encontrar W ou WA, de Wait for Acknowledgement, como um evento na sequência. Significa que esgotaste a janela e tens de esperar. Escreve uma continuação para cada protocolo, sem inventar confirmações, falhas ou prazos expirados. Começa por riscar apenas o que ficou confirmado.",
      "Dois bits dão quatro números. RR um confirma a zero e deixa a um pendente. Em repetição seletiva metade de quatro são dois lugares. Só podes acrescentar a dois. Agora escreves WA.",
      "Em Go-Back-N tens três lugares, por isso cabem mais duas, a dois e a três. A próxima seria a zero, mas tens primeiro de libertar espaço. Um erro frequente é recomeçar a contar a janela inteira sempre que chega uma confirmação.",
    ],
  ),
  s(
    "A janela que enche o canal",
    [
      row(
        "Sem erros, RR imediato de duração desprezável.<br>a = p/t mede a propagação em tempos de trama.",
      ),
      fig(
        315,
        "Eficiência cresce com a janela até ao ponto de transmissão contínua. Exemplo para a igual a dois.",
        arrow(160, 245, 1590, 245),
        arrow(160, 245, 160, 20),
        txt(52, 55, "S"),
        txt(1610, 242, "W"),
        line(160, 55, 960, 55, "muted", 3, true),
        txt(133, 55, "1", "ink", 40, "end"),
        at(
          1,
          path("M160 245 L960 55 L1480 55", "blue", 7),
          line(960, 55, 960, 245, "blue", 3, true),
          ...[1, 2, 3, 4, 5, 6, 7, 8].map(
            (i) =>
              dot(160 + 160 * i, 245 - 38 * Math.min(i, 5), 9) +
              txt(160 + 160 * i, 282, String(i), "ink", 38),
          ),
          txt(578, 92, "a = 2", "blue", 42),
          txt(1240, 117, "sem pausas", "blue", 42),
        ),
      ),
      eq("S = mín(1, W / (1 + 2a))", 1),
      row("Janela mínima para S = 1 · arredonda 1 + 2a para cima.", 2),
    ],
    [
      "Uma trama demora t a sair e a resposta volta ao fim de t mais duas propagações. Divide esse ciclo por t. Obténs um mais duas vezes a, o número de tempos de trama até poderes reutilizar o primeiro lugar. Supõe que cada viagem demora o equivalente a duas tramas.",
      "A primeira resposta chega ao fim de cinco tempos. Com três lugares envias três e ficas parado dois. Com cinco, quando terminas a quinta já podes lançar a sexta. O gráfico sobe um quinto por lugar e depois fica horizontal. O mínimo na fórmula impede eficiências acima de cem por cento.",
      "Se o quociente do ciclo por t der cinco vírgula um, cinco ainda deixam uma pausa. Escolhe seis. Só depois de calcular a janela é que escolhes quantos bits usar nos números das tramas.",
    ],
  ),
  q(
    "Sete lugares chegam no satélite?",
    [
      row(
        "400 kbit/s · 200 octetos por trama · 45 ms por sentido.<br>Sem erros, RR desprezável. GBN com três bits.",
      ),
      eq("t = 4 ms  ·  1 + 2a = 1 + 90/4 = 23,5", 1),
      eq("R = 400 × 7/23,5 ≈ 119,15 kbit/s", 2),
      table(
        [
          ["Para W = 24", "Números necessários", "Mínimo de bits"],
          ["GBN", "25", "5"],
          ["SR", "48", "6"],
        ],
        [3, 3, 3],
      ),
    ],
    [
      "O satélite introduz uma espera considerável. Com os três bits disponíveis, que débito máximo obténs em Go-Back-N? Depois imagina que podes alterar o cabeçalho. Quantos bits precisas para manter a transmissão contínua em cada variante? Guarda as casas decimais enquanto calculas o débito.",
      "Duzentos octetos dão mil e seiscentos bits. A trama sai em quatro milissegundos. Os noventa milissegundos de ida e volta somam vinte e dois tempos e meio de trama. Acrescenta um pela transmissão.",
      "Com três bits podes manter sete pendentes. Divide sete por vinte e três e meio e multiplica pela capacidade. Arredondar o denominador agora dava um débito demasiado baixo.",
      "Para a janela sim, arredonda para vinte e quatro. Cinco bits dão trinta e dois números, suficientes em Go-Back-N. Para ter quarenta e oito ou mais em repetição seletiva precisas de seis bits.",
    ],
  ),
  q(
    "E se a janela já estiver fixa?",
    [
      row(
        "W = 3 · 1 Mbit/s · p = 2 ms · sem erros · RR ideal.<br>Qual é a trama mais curta que evita pausas?",
      ),
      eq("1 + 2p/t ≤ 3  ⇒  4 ms ≤ 2t", 1),
      eq("t ≥ 2 ms  ⇒  L ≥ 2 000 bits", 2),
      row("Para L = 2 000 bits e S ≥ 80 %, qual é o maior p?", 3),
      eq("1 + 2p/t ≤ 3/0,8  ⇒  p ≤ 2,75 ms", 4),
    ],
    [
      "Até aqui escolhíamos a janela. Agora só temos três lugares. Qual é o menor comprimento de trama que nos deixa transmitir sem parar? Desenha o primeiro ciclo. O RR é imediato, não se perde e tem duração desprezável.",
      "Depois de sair o último bit da primeira trama, ele ainda tem de chegar ao destino e a confirmação tem de voltar. Nesse intervalo podemos enviar mais duas tramas. Juntas têm de ocupar pelo menos quatro milissegundos.",
      "Precisamos de dois milissegundos por trama. A mil bits por milissegundo são dois mil bits. Confere. Aos seis milissegundos acaba a terceira trama e chega a primeira confirmação.",
      "Agora mantém os dois mil bits e afasta os equipamentos. Qual é o maior tempo de propagação que ainda nos permite aproveitar oitenta por cento da capacidade?",
      "Divide os três lugares por zero vírgula oito. O ciclo pode durar até três vírgula setenta e cinco tempos de trama, ou sete e meio milissegundos. Tira dois da transmissão e divide o resto pelos dois sentidos. Se te pedirem a distância, multiplica este tempo pela velocidade de propagação. Se exigirem mais de oitenta por cento, o valor do limite já não serve.",
    ],
  ),
  escolha(
    "Que números ainda cabem?",
    "Go-Back-N, W = 5, números de 0 a 7. Sem pendentes, o emissor envia I(6), I(7), I(0), I(1) e recebe RR(0). Sem mais respostas nem timeout, que tramas novas pode enviar até parar?",
    [
      "I(2) e I(3)",
      "I(2), I(3), I(4) e I(5)",
      "I(2), I(3) e I(4)",
      "I(0), I(1) e I(2)",
    ],
    "C",
    "Pendentes após RR(0) · I(0) e I(1).",
    [
      "Desenha cinco lugares e escreve por cima os números que estão a ser usados. Lê o RR que chegou e escreve a sequência completa de novos envios possíveis até a janela voltar a encher. Quero a ordem exata.",
      "O zero em RR zero é o primeiro número que ainda se espera. Foi confirmada a seis e também a sete. A zero e a um estão no fio ou à espera de confirmação. Antes do RR já havia um lugar vazio.",
      "Ficam três lugares e o próximo número novo é dois. Envia dois, três e quatro. Quem escolheu A contou apenas os dois lugares acabados de libertar. A B também libertou a zero. A D começou a repetir dados sem ter recebido um pedido de repetição.",
    ],
  ),
  q(
    "Quantos RR podem perder-se?",
    [
      row(
        "GBN · W = 7 · t = 1 ms · p = 1,5 ms. Cada trama gera logo um RR de duração desprezável. Evita qualquer pausa.",
      ),
      fig(
        325,
        "Sete transmissões consecutivas, com as confirmações previstas aos quatro, cinco, seis e sete milissegundos.",
        ...Array.from(
          { length: 7 },
          (_, i) =>
            box(160 + i * 185, 18, 181, 78) +
            txt(250 + i * 185, 57, "I(" + i + ")", "blue", 40),
        ),
        arrow(160, 115, 1595, 115),
        txt(1630, 115, "ms", "ink", 38),
        ...Array.from({ length: 8 }, (_, i) =>
          txt(160 + i * 185, 154, String(i), "ink", 38),
        ),
        at(
          1,
          ...[1, 2, 3, 4].map(
            (i) =>
              arrow(
                160 + (3 + i) * 185,
                256,
                160 + (3 + i) * 185,
                189,
                i === 4 ? "green" : "red",
              ) +
              txt(
                160 + (3 + i) * 185,
                288,
                "RR(" + i + ")",
                i === 4 ? "green" : "red",
                39,
              ),
          ),
        ),
      ),
      eq("Margem = 7 − 4 = 3 confirmações", 2),
    ],
    [
      "Todas as tramas de dados chegam bem. Só se perdem respostas consecutivas, logo desde a primeira, e os temporizadores dão folga suficiente. Até quantas podes perder sem interromper o envio? Desenha primeiro o instante em que precisas de espaço para lançar a oitava trama.",
      "A zero termina de sair ao fim de um milissegundo. Soma três de propagação total. RR um estaria cá aos quatro. Como cada trama demora um milissegundo, as respostas seguintes chegariam aos cinco, seis e sete. A última dessas chega precisamente a tempo.",
      "Podes perder as três primeiras. RR quatro confirma de uma vez zero a três e liberta quatro lugares. Se perdesses também essa, o próximo RR só chegaria aos oito e terias um milissegundo de silêncio.",
    ],
  ),
  q(
    "Quantas tramas voltam atrás?",
    [
      row(
        "GBN · W = 7 · t = 1 ms · p = 1,5 ms. Perde-se I(0). A primeira trama fora de ordem gera logo REJ(0) de duração desprezável. Sem timeout.",
      ),
      fig(
        350,
        "Tempos de envio e de chegada à outra estação. O pedido regressa aos cinco milissegundos.",
        txt(255, 66, "Emissor", "ink", 42, "end"),
        txt(255, 275, "Recetor", "ink", 42, "end"),
        ...[0, 1, 2, 3, 4].map(
          (i) =>
            box(300 + 210 * i, 25, 205, 80, i === 0 ? "red" : "blue") +
            txt(402 + 210 * i, 65, "I(" + i + ")"),
        ),
        ...[0, 1, 2, 3, 4, 5].map((i) =>
          txt(300 + 210 * i, 139, i + " ms", "muted", 36),
        ),
        at(
          1,
          arrow(720, 169, 1035, 275, "blue"),
          txt(995, 318, "I(1) aos 3,5 ms", "blue", 40),
          arrow(1035, 275, 1350, 169, "red"),
          txt(1370, 257, "REJ(0)", "red", 42),
        ),
      ),
      eq("Repetem-se I(0) a I(4) · 5 tramas", 2),
    ],
    [
      "Mantemos sete lugares, um milissegundo para transmitir e um e meio para propagar em cada sentido. O recetor ignora a perda da zero até ver uma lacuna. Quantas tramas já terão saído quando a rejeição chegar? Considera que o emissor trata a resposta antes de começar outra trama nesse mesmo instante.",
      "Quem denuncia a falta é a um. O último bit da um sai aos dois milissegundos e chega aos três e meio. A resposta precisa de mais um e meio para voltar. Chega aos cinco, precisamente quando acaba de sair a quatro.",
      "Voltas à zero e repetes até à quatro, cinco tramas ao todo. Sete era o limite de pendentes. Aqui o pedido chegou antes de atingires esse limite. Se o recetor detetasse e sinalizasse logo o erro da zero, o instante seria outro.",
    ],
  ),
  q(
    "Quando acaba o bloco?",
    [
      row(
        "Oito tramas, W = 3, t = 2 ms e p = 4 ms. Sem erros.<br>Cada RR é imediato e de tamanho desprezável.",
      ),
      fig(
        285,
        "As transmissões arrancam aos zero, dez e vinte milissegundos. A última acaba aos vinte e quatro.",
        at(
          1,
          ...[0, 2, 4, 10, 12, 14, 20, 22].map(
            (t, i) =>
              box(70 + 46 * t, 25, 90, 78) +
              txt(115 + 46 * t, 64, String(i + 1), "blue", 40),
          ),
          arrow(70, 126, 1615, 126),
          ...[0, 6, 10, 16, 20, 24].map((t) =>
            txt(70 + 46 * t, 165, String(t), "ink", 38),
          ),
          txt(1630, 165, "ms", "ink", 36),
        ),
        at(
          2,
          arrow(1174, 217, 1358, 217, "blue"),
          arrow(1358, 217, 1542, 217, "green"),
          txt(1358, 262, "28", "blue", 38),
          txt(1542, 262, "32", "green", 38),
        ),
      ),
      eq("Última receção · 24 + 4 = 28 ms", 2),
      eq("Último RR · 28 + 4 = 32 ms", 2),
    ],
    [
      "Um ficheiro curto cabe em oito tramas completas. Quando recebe o destinatário o último bit? E quando é que o emissor fica a saber disso? Numera as tramas pela posição no ficheiro, de um a oito. Tenta marcar no papel cada arranque, incluindo o do último grupo incompleto.",
      "A resposta à primeira chega aos dez milissegundos, dois de envio mais oito de propagação. Entretanto as três primeiras ocuparam seis milissegundos. As três seguintes arrancam aos dez, doze e catorze. A sétima começa aos vinte e só sobra mais uma. A última transmissão acaba aos vinte e quatro.",
      "O último bit ainda viaja quatro milissegundos. A confirmação viaja outros quatro. Se cada trama levar mil bits úteis, o débito até ao último RR é oito mil bits a dividir por trinta e dois milissegundos. Dá duzentos e cinquenta quilobits por segundo. O débito de uma transferência longa não te dava o instante exato do fim.",
    ],
  ),
  q(
    "Qual é o débito com erros?",
    [
      row(
        "SR · W = 4 · tramas de 2 000 bits a 1 Mbit/s · p = 5 ms.<br>Erros de bit independentes, BER = 0,0001. RR ideal.",
      ),
      eq("1 + 2a = 1 + 10/2 = 6", 1),
      eq("1 − e = (1 − 0,0001)²⁰⁰⁰ ≈ 0,8187", 2),
      eq("S ≈ (4/6) × 0,8187 ≈ 54,58 %", 3),
      row("R ≈ 545,8 kbit/s com repetição seletiva ideal.", 3),
    ],
    [
      "O enunciado deu a probabilidade de erro de um bit, a BER. Para calcular o débito interessa saber quantas tramas inteiras passam sem erro. Assume deteção de qualquer erro, confirmações perfeitas e repetição seletiva sem pausas adicionais. Que parte da capacidade sobra para dados novos?",
      "A transmissão demora dois milissegundos. A viagem de ida e volta demora dez. Portanto a janela cobre quatro dos seis tempos necessários. Mesmo com um canal perfeito já perderias um terço da capacidade.",
      "Um bit passa com probabilidade zero vírgula nove nove nove nove. Para passarem os dois mil, multiplica esse valor por ele próprio duas mil vezes. O complemento é e, a probabilidade de erro da trama, também chamada FER.",
      "Das oportunidades que a janela permite usar, cerca de oitenta e dois por cento resultam. Multiplica as duas frações e só depois converte em débito.",
    ],
  ),
  q(
    "A correção compensa?",
    [
      row(
        "SR · W = 4 · 1 Mbit/s · p = 5 ms · RR ideal.<br>A 2 000 bits úteis juntam-se 500 de correção. Ainda falham 5 % das tramas. Superamos os 546 kbit/s úteis sem correção?",
      ),
      eq("t = 2,5 ms  ⇒  1 + 2a = 1 + 10/2,5 = 5", 1),
      eq("S ≈ (4/5) × 0,95 = 76 %", 2),
      eq("760 × 2 000/2 500 = 608 kbit/s úteis", 3),
    ],
    [
      "Vamos proteger os mesmos dois mil bits com um código corretor, a tal FEC. Os erros que o código não consegue corrigir ainda obrigam a repetir a trama. O enunciado já dá a fração que falha depois da correção. Compensa gastar mais quinhentos bits em cada envio?",
      "No fio contam os dois mil e quinhentos bits. Cada trama demora dois milissegundos e meio a sair. Agora a janela cobre quatro dos cinco tempos de trama do ciclo.",
      "Em cada cem tentativas, noventa e cinco passam. Multiplico por quatro quintos e obtenho setenta e seis por cento de eficiência. A um megabit por segundo são setecentos e sessenta quilobits por segundo, incluindo a correção.",
      "Só dois mil em cada dois mil e quinhentos bits pertencem ao ficheiro. Multiplica por essa fração. Chegam seiscentos e oito quilobits úteis por segundo. Neste caso compensa, porque antes ficávamos pelos quinhentos e quarenta e seis.",
    ],
  ),
  s(
    "Quanto custa cada erro?",
    [
      row(
        "Modelo ideal · S<sub>0</sub> é a eficiência sem erros. Cada tentativa falha com probabilidade e, de forma independente.",
      ),
      eq("SR · S ≈ S<sub>0</sub> × (1 − e)", 1),
      fig(
        185,
        "Em Go-Back-N uma tentativa falhada desperdiça também as transmissões seguintes até à recuperação.",
        at(
          2,
          box(55, 20, 320, 84, "red"),
          txt(215, 62, "falha", "red"),
          box(375, 20, 900, 84, "orange"),
          txt(825, 62, "2a tempos desperdiçados", "orange"),
          box(1275, 20, 350, 84, "blue"),
          txt(1450, 62, "repetição", "blue"),
          arrow(55, 151, 1625, 151),
        ),
      ),
      eq("GBN · S ≈ (1 − e) / (1 + 2ae)", 2),
      row("GBN nesta conta exige janela suficiente para não parar.", 2),
    ],
    [
      "Queremos comparar duas estratégias para uma transferência longa com dados sempre disponíveis. Chamamos S zero à eficiência que já calculaste sem erros. Desprezamos o tempo de transmitir os RR e supomos que estes chegam sempre. O ponto delicado é o tempo que perdes depois de uma falha.",
      "Na aproximação seletiva, cada erro custa a própria tentativa. As tramas boas adiantadas aproveitam-se. Multiplicas a fração de oportunidades disponíveis pela probabilidade de sucesso.",
      "Em Go-Back-N com janela suficiente para transmissão contínua, o modelo cobra mais uma ida e volta por falha. Por cada cem tentativas relevantes, se dez falharem, aproveitas noventa e gastas cem tempos mais dez vezes dois a. Divide tudo por cem e aparece a fórmula. E se a janela encher antes de a resposta voltar?",
    ],
  ),
  q(
    "E se o emissor já tiver parado?",
    [
      row(
        "GBN · W = 3 · t = 1 ms · p = 2 ms · RR ideal.<br>FER = 10 %, erros independentes. Qual é a eficiência no modelo da cadeira?",
      ),
      eq("W &lt; 1 + 2a  ⇒  S<sub>0</sub> = 3/5", 1),
      eq("S ≈ S<sub>0</sub> × (1 − e) / (1 + (W − 1)e)", 2),
      eq("S ≈ (3/5) × 0,9 / 1,2 = 45 %", 3),
    ],
    [
      "A probabilidade de uma trama falhar, e, é zero vírgula um. Com três lugares e uma ida e volta de quatro milissegundos, podes mesmo deitar fora quatro tramas depois de uma falha? Conta quantas cabem atrás da primeira.",
      "O primeiro ciclo dura cinco tempos de trama. Só conseguimos usar três. Mesmo sem erros, a eficiência fica pelos sessenta por cento.",
      "Neste modelo, uma falha custa a própria tentativa e mais os outros dois lugares da janela. Daí o W menos um no denominador. Se W fosse um, só repetíamos a própria trama e voltávamos a Stop and Wait.",
      "Por cada dez tentativas, em média, nove resultam e uma desperdiça dois lugares extra. Aproveitamos nove lugares em doze. Multiplica pelos três quintos e obténs quarenta e cinco por cento. Para descobrir a BER a partir de uma eficiência, primeiro compara a meta com a eficiência sem erros. Se for possível, isola a FER nesta conta e depois desfaz a potência que liga a FER à BER.",
    ],
  ),
  q(
    "Tramas maiores compensam?",
    [
      row(
        "8 Mbit/s · p = 3 ms · cinco bits. RR ideal.<br>Compara GBN e SR com as janelas máximas.",
      ),
      table(
        [
          ["Comprimento", "Erro por trama", "t", "1 + 2a"],
          ["2 000 bits", "1 %", "0,25 ms", "25"],
          ["4 000 bits", "2 %", "0,50 ms", "13"],
        ],
        [0, 0, 0],
      ),
      eq("GBN · 24 × 0,01 = 12 × 0,02 = 0,24", 1),
      row("GBN, W = 31 · 79,84 % e 79,03 %.", 2),
      row("SR, W = 16 · 63,36 % e 98 %.", 3),
    ],
    [
      "Ao duplicar a trama, o canal fica ocupado durante o dobro do tempo em cada envio, mas o enunciado também duplica a probabilidade de erro. Calcula as quatro eficiências. Olha com atenção para as janelas máximas. A mesma quantidade de bits de numeração dá limites diferentes.",
      "Em Go-Back-N tens trinta e um lugares, suficientes para ambos os casos. Repara no denominador. Vinte e quatro vezes um por cento e doze vezes dois por cento dão ambos zero vírgula vinte e quatro. Será que isto torna as eficiências iguais?",
      "Os numeradores diferem. A trama maior tem uma probabilidade de sucesso ligeiramente inferior e aqui perde por menos de um ponto percentual.",
      "Em repetição seletiva só tens dezasseis lugares. Com a trama curta multiplicas dezasseis sobre vinte e cinco por zero vírgula noventa e nove. A comprida já enche o canal e só descontas os erros. Se te derem uma BER fixa, recalcula a FER e o tempo de envio para cada tamanho permitido antes de comparar os débitos úteis.",
    ],
  ),
  q(
    "E com capacidade quase infinita?",
    [
      row(
        "W = 7 · 1 600 bits por trama · p = 20 ms.<br>RR ideal, sem erros. Pode o débito chegar a 1 Mbit/s?",
      ),
      eq("R = mín(C, W × L / (t + 2p))", 1),
      fig(
        225,
        "O débito cresce primeiro com a capacidade e depois aproxima-se do limite de 280 quilobits por segundo.",
        at(
          2,
          arrow(155, 190, 1570, 190),
          arrow(155, 190, 155, 8),
          txt(105, 52, "R"),
          txt(1610, 190, "C"),
          line(155, 35, 1530, 35, "muted", 3, true),
          path(
            "M155 190 L335 57.14 L365 54.37 L470 48.48 L575 45.33 L785 42.05 L995 40.35 L1415 38.61",
            "blue",
            6,
          ),
          txt(1080, 110, "limite de 280 kbit/s", "blue", 44),
        ),
      ),
      eq("R ≤ 7 × 1 600 / 0,040 = 280 000 bit/s", 2),
    ],
    [
      "Imagina que podes comprar uma ligação tão rápida quanto quiseres, mas os dois equipamentos mantêm exatamente a mesma janela e a mesma distância. Consegues atingir um megabit por segundo? Pensa no número de bits que estás autorizado a lançar antes da primeira resposta.",
      "Cada ciclo admite no máximo sete tramas, portanto onze mil e duzentos bits. Divide esse orçamento pelo tempo até regressar a primeira confirmação. Se o resultado exceder a capacidade física, manda a capacidade. É a mesma fórmula de eficiência multiplicada por C.",
      "À medida que C aumenta, o tempo de transmissão aproxima-se de zero. Os quarenta milissegundos de propagação ficam. Mesmo no limite só consegues duzentos e oitenta quilobits por segundo. Para ir mais longe tens de rever a janela, o tamanho das tramas ou a distância.",
    ],
  ),
  pausa(
    "Compensa duplicar o débito?",
    [
      row(
        "Stop-and-Wait, sem erros. A trama tem 1 000 B, dos quais 900 B são dados. A propagação é de 2 ms por sentido. ACK imediato de duração desprezável.",
      ),
      row(
        "Ao passar de 2 para 4 Mbit/s, quanto cresce o débito útil, em percentagem?",
      ),
      row("2 Mbit/s · ciclo de 4 + 4 = 8 ms · 7 200 / 0,008 = 900 kbit/s", 1),
      row("4 Mbit/s · ciclo de 2 + 4 = 6 ms · 7 200 / 0,006 = 1 200 kbit/s", 2),
      eq("Ganho = 300 / 900 ≈ 33,3 %", 3),
    ],
    [
      "Vão cobrar o dobro por uma ligação com o dobro do débito. A aplicação quer saber que ganho vai sentir. Estima primeiro se esperas ganhar mais ou menos de cinquenta por cento. Depois faz a conta para esta trama.",
      "Na ligação atual saem oito mil bits em quatro milissegundos. Até chegar a confirmação gastamos mais quatro. Para a aplicação só contam os novecentos bytes de dados. São sete mil e duzentos bits em oito milissegundos.",
      "Na ligação nova a emissão demora dois milissegundos, mas a distância é a mesma. O ciclo dura seis milissegundos. O débito útil passa a um milhão e duzentos mil bits por segundo.",
      "O aumento é de trezentos quilobits por segundo sobre os novecentos iniciais. Ganhas um terço. Se calculaste vinte e cinco por cento, encontraste a redução da duração do ciclo. A pergunta era sobre a quantidade entregue em cada segundo.",
    ],
  ),
  q(
    "Quem deve repetir o pacote?",
    [
      row(
        "Três ligações independentes de 10 Mbit/s. Cada uma perde 10 % dos pacotes. Ignora outras limitações.",
      ),
      fig(
        230,
        "Uma falha na última ligação pode ser recuperada pelo último nó ou pela origem.",
        ...[0, 1, 2, 3].map(
          (i) =>
            dot(145 + i * 460, 84, 21, "ink") +
            txt(
              145 + i * 460,
              31,
              ["Origem", "A", "B", "Destino"][i],
              "ink",
              40,
            ),
        ),
        ...[0, 1, 2].map((i) =>
          arrow(180 + i * 460, 84, 570 + i * 460, 84, i === 2 ? "red" : "blue"),
        ),
        at(1, arrow(145, 150, 1525, 150, "blue")),
        at(2, arrow(1065, 206, 1525, 206, "green")),
      ),
      eq("Extremo a extremo · 10 × 0,9³ = 7,29 Mbit/s", 1),
      eq("Ligação a ligação · 10 × 0,9 = 9 Mbit/s", 2),
    ],
    [
      "Se um pacote se perder entre B e o destino, quem ainda tem uma cópia para o repetir? Compara guardar só na origem com permitir repetições em cada ligação. Estamos a estimar o débito sustentado com ligações a trabalhar em simultâneo, sem congestionamento nem tempo perdido em confirmações.",
      "Se repetires sempre desde a origem, cada tentativa precisa de passar três vezes seguidas. Multiplica nove décimos três vezes. A primeira ligação gasta parte da capacidade a refazer trabalho das seguintes.",
      "Com recuperação local, cada ligação consegue entregar nove megabits por segundo. Manda a mais lenta, aqui todas iguais. O custo é guardar cópias nos nós intermédios. Com erros raros, repetir só nos extremos dá quase o mesmo resultado e simplifica o interior. E continua a ser preciso lidar com perdas por outras causas. Por exemplo, uma fila pode encher.",
    ],
  ),
  q(
    "Detetar obriga a repetir?",
    [
      row(
        "O recetor descarta uma trama com erro. Onde pode a falta de confirmação levar a uma repetição local?",
      ),
      table([
        ["Ligação", "Espera ACK?", "Volta a enviar?"],
        ["Ethernet por cabo", "Não", '<span data-show="1">Não</span>'],
        ["PPP básico", "Não", '<span data-show="1">Não</span>'],
        [
          "Wi-Fi, envio individual",
          "Sim",
          '<span data-show="2">Pode repetir</span>',
        ],
      ]),
      eq("Distingue a verificação da recuperação.", 2),
    ],
    [
      "Vamos comparar uma rede local por cabo, a Ethernet, um protocolo que liga duas pontas diretamente, o PPP, e uma rede local sem fios, o Wi-Fi. A coluna do meio indica se o emissor espera a confirmação de cada trama. Se a trama se estragar pelo caminho, em que caso pode o emissor dar pela falta da confirmação?",
      "Nas duas primeiras linhas, o recetor deita fora a trama e o emissor nem dá pelo erro. Aqui, a Ethernet e o PPP básico, de Point to Point Protocol, não recuperam a trama. Se for preciso recuperar os dados, outra camada pode tratar disso.",
      "Nas redes locais sem fios, ou WLAN, o exemplo que vamos tratar é o Wi-Fi. Num envio individual é habitual esperar uma confirmação e voltar a tentar se ela faltar. Existe um limite de tentativas. Portanto, mesmo com repetição local, a entrega final ainda pode falhar.",
    ],
  ),
];
