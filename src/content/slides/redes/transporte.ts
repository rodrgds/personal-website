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
  arrow,
  at,
} from "./kit";

// O tempo corre para baixo. Cada seta sai de um extremo e chega ao outro.
function troca(
  alt: string,
  eventos: [number, "ida" | "volta" | "perda", string][],
) {
  const fundo = 72 + eventos.length * 100;
  return fig(
    fundo + 12,
    alt,
    txt(160, 34, "A", "blue"),
    txt(1520, 34, "B", "green"),
    ...[160, 1520].map((x) => line(x, 73, x, fundo, "muted", 4, true)),
    ...eventos.map(([passo, sentido, legenda], i) => {
      const y = 141 + i * 100;
      const volta = sentido === "volta";
      const cor = volta ? "green" : sentido === "perda" ? "red" : "blue";
      return at(
        passo,
        txt(840, y - 37, legenda, cor, 43),
        arrow(
          volta ? 1520 : 160,
          y,
          volta ? 160 : sentido === "perda" ? 1300 : 1520,
          y + 29,
          cor,
        ),
        sentido === "perda" ? txt(1350, y + 26, "×", "red", 64) : "",
      );
    }),
  );
}

export default [
  s(
    "A que programa se entrega?",
    [
      row("Chegou um pacote. Duas aplicações esperam dados."),
      fig(
        340,
        "O endereço IP leva ao computador e a porta permite escolher o socket.",
        box(30, 112, 400, 116),
        txt(230, 170, "192.0.2.7"),
        arrow(430, 170, 645, 170),
        txt(808, 170, "Porta?"),
        at(
          1,
          arrow(953, 170, 1150, 80, "green"),
          arrow(953, 170, 1150, 260, "muted"),
          box(1160, 20, 480, 120, "green"),
          txt(1400, 80, "Socket · 5001"),
          box(1160, 200, 480, 120, "muted"),
          txt(1400, 260, "Socket · 5002"),
        ),
      ),
      row(
        "Cada porta ocupa 16 bits. Há 65 536 valores possíveis por protocolo.",
        1,
      ),
    ],
    [
      "Imagina que escreves uma mensagem enquanto ouves um relato no mesmo computador. As duas aplicações recebem dados pelo mesmo endereço IP. Como é que o sistema sabe onde deixar a próxima mensagem? É aqui que entra a camada de transporte, entre a rede e os programas que estás a usar.",
      "Cada programa pede ao sistema operativo um ponto por onde possa enviar e receber dados. Chamamos socket a esse ponto. Uma porta é um número que ajuda o sistema a encontrar o socket certo. Aqui, se o destino indicar a porta cinco mil e um, os dados seguem para cima. Com dezasseis bits cabem os valores de zero a sessenta e cinco mil quinhentos e trinta e cinco. Alguns estão reservados.",
    ],
  ),
  s(
    "Duas conversas no mesmo IP",
    [
      fig(
        410,
        "Dois clientes locais enviam para uma porta de serviço. A resposta troca as portas.",
        box(20, 18, 390, 120),
        txt(215, 78, "A · 51001"),
        box(20, 265, 390, 120),
        txt(215, 325, "A · 51002"),
        box(1250, 142, 400, 120, "green"),
        txt(1450, 202, "B · 9000"),
        arrow(410, 78, 1250, 173, "blue"),
        arrow(410, 325, 1250, 235, "blue"),
        at(
          1,
          arrow(1250, 255, 410, 364, "orange"),
          txt(925, 360, "resposta", "orange"),
        ),
      ),
      row("Multiplexar é juntar tráfego de vários sockets."),
      eq("B, porta 9000 → A, porta 51002", 1),
    ],
    [
      "No computador A, dois clientes, ou seja, dois programas que pedem um serviço, contactam o mesmo servidor B. O servidor recebe pedidos numa porta conhecida dos clientes. A cada cliente o sistema atribuiu uma porta temporária, também chamada efémera. Juntar estes dois fluxos para os enviar pela mesma camada de rede chama-se multiplexagem. Cada envio leva consigo as portas de origem e de destino.",
      "Segue a resposta ao segundo pedido. B aproveita a origem do pedido para preencher o destino da resposta. O sistema de A vê a porta cinquenta e um mil e dois e entrega os dados ao segundo cliente. Separar o tráfego à chegada chama-se desmultiplexagem. Repara que A e B trocaram de papel como origem e destino.",
    ],
  ),
  s(
    "UDP entrega mensagens",
    [
      row("<b>UDP</b> significa <i>User Datagram Protocol</i>."),
      fig(
        330,
        "Cabeçalho UDP com dois campos de 16 bits por linha e dados abaixo.",
        ...[
          "Porta de origem",
          "Porta de destino",
          "Comprimento",
          "Soma de controlo",
        ].map((t, i) => {
          const x = 130 + (i % 2) * 710,
            y = 12 + Math.floor(i / 2) * 100;
          return box(x, y, 710, 100) + txt(x + 355, y + 50, t);
        }),
        at(
          1,
          box(130, 212, 1420, 104, "green"),
          txt(840, 264, "Uma mensagem com 40 bytes", "green"),
        ),
      ),
      eq("Comprimento = 8 + 40 = 48 bytes", 1),
      row("O envio dispensa uma ligação prévia.", 1),
    ],
    [
      "A sigla UDP lê-se User Datagram Protocol. O UDP envia uma mensagem de cada vez. A unidade que segue para a rede chama-se datagrama. Em cima vês o cabeçalho, a parte que o transporte acrescenta. Cada um dos quatro campos ocupa dezasseis bits. As portas já conheces. A soma de controlo permite detetar alterações acidentais nos dados ou no cabeçalho. Detetar um erro e recuperar os dados são operações diferentes.",
      "Quatro vezes dezasseis dá sessenta e quatro bits, ou oito bytes. O comprimento inclui esses oito bytes e a mensagem. Fica de fora o cabeçalho IP. Podes enviar logo o primeiro datagrama. Se enviares dois, o recetor distingue as mensagens que recebe, mas pode recebê-las pela ordem inversa. Se uma se perder, o UDP não a volta a enviar. Quando a mensagem faz falta, a aplicação tem de tratar disso.",
    ],
  ),
  s(
    "TCP entrega uma sequência",
    [
      row("<b>TCP</b> significa <i>Transmission Control Protocol</i>."),
      fig(
        386,
        "Duas escritas de três bytes podem chegar em leituras de dois e quatro bytes.",
        ...["Escritas", "Leituras"].map((label, i) =>
          at(
            i,
            txt(20, 92 + 205 * i, label, "ink", 46, "start"),
            ...[..."ABCDEF"].map((letra, j) => {
              const x = 320 + j * 213 + (j >= 3 - i ? 45 : 0);
              return (
                box(x, 22 + 205 * i, 213, 140, j >= 3 - i ? "green" : "blue") +
                txt(x + 106, 92 + 205 * i, letra, "ink", 58)
              );
            }),
          ),
        ),
        arrow(845, 172, 845, 218, "muted"),
      ),
      row("A aplicação define onde acaba cada mensagem.", 1),
    ],
    [
      "TCP vem de Transmission Control Protocol. Atenção ao verbo da pergunta. O que recebe o TCP do IP? Tal como o UDP, recebe um serviço sem ligação e sem garantia de entrega, tanto em IPv4 como em IPv6. E o que oferece à aplicação? Uma ligação fiável nos dois sentidos. O TCP retransmite dados em falta, entrega os bytes por ordem, sem repetições, e sinaliza uma falha se não conseguir recuperar. Aqui o programa escreveu A, B, C de uma vez e D, E, F a seguir.",
      "O outro programa pediu dados e recebeu só A e B. Na leitura seguinte obteve os quatro bytes restantes. Está tudo certo. As fronteiras entre escritas desapareceram. Se cada escrita era uma mensagem, como se sabe onde acaba a primeira? Os programas podem combinar um separador, como uma mudança de linha, ou escrever o comprimento antes de cada mensagem.",
    ],
  ),
  q(
    "UDP ou TCP?",
    [
      row("Uma consulta curta, um anexo de email e uma chamada de voz."),
      table(
        [
          ["Tarefa", "O que importa", "Escolha típica"],
          ["Consulta", "Repetir se necessário", "UDP"],
          ["Anexo", "Receber todos os bytes", "TCP"],
          ["Voz", "Chegar a tempo", "UDP"],
        ],
        [0, 1, 2, 2],
      ),
    ],
    [
      "Tenta escolher um transporte para cada caso. A consulta pede o endereço correspondente a um nome e cabe num só datagrama. A aplicação consegue repetir a pergunta. Para o anexo e para a voz, imagina que faltam vinte milissegundos de dados. Em qual deles aceitarias esperar para recuperar o que falta? Decide antes de veres as escolhas.",
      "Numa consulta curta é comum usar UDP. Evita-se o tempo de abrir uma ligação. Se a resposta faltar, quem fez a pergunta pode repeti-la. Há também consultas de nomes feitas por TCP.",
      "O anexo precisa de chegar inteiro, por isso o envio de correio usa normalmente TCP. Na chamada, uma amostra que chega depois de o som já ter sido reproduzido perdeu a utilidade. É comum usar UDP e deixar a aplicação disfarçar essa falha. E para enviar vídeo a um grupo em multicast? Também podes usar UDP. Uma ligação TCP só junta dois extremos.",
    ],
  ),
  s(
    "O servidor fica à escuta",
    [
      table(
        [
          ["Chamada em C", "Efeito no servidor TCP"],
          ["socket", "Cria um socket"],
          ["bind", "Associa o IP local e a porta"],
          ["listen", "Ativa a escuta"],
          ["accept", "Devolve um socket para o cliente"],
        ],
        [0, 0, 0, 0, 2],
      ),
      row(
        "O cliente cria o seu socket e chama <b>connect</b> com o endereço e a porta do servidor.",
        1,
      ),
      row("O socket de escuta continua disponível.", 2),
    ],
    [
      "No laboratório, o programa em C pede ao sistema operativo um socket. Recebe um número, o descritor, que identifica esse objeto dentro do programa. A chamada bind fixa o endereço local e a porta onde o serviço responde. A chamada listen prepara uma fila para ligações que aguardam atendimento. Guarda o descritor desse socket de escuta.",
      "Do outro lado, o cliente também começa por criar um socket. Depois chama connect, indicando o destino. Os dois sistemas tratam de estabelecer a ligação TCP. O cliente costuma deixar a escolha da sua porta ao sistema.",
      "Quando o servidor chama accept, pode ficar à espera. Assim que aceita uma ligação, recebe outro descritor. Usa esse novo socket para ler e escrever dados daquele cliente. Pode voltar a chamar accept no descritor inicial para atender outro cliente.",
    ],
  ),
  q(
    "Quantos sockets no servidor?",
    [
      row(
        "B aceitou os dois clientes TCP e continua à escuta. Em UDP, quantos sockets bastam?",
      ),
      table([
        ["Origem", "Destino", "Protocolo"],
        ["A · 5001", "B · 9000", "TCP"],
        ["A · 5002", "B · 9000", "TCP"],
        ["A · 5001", "B · 9000", "UDP"],
        ["A · 5002", "B · 9000", "UDP"],
      ]),
      row("TCP tem dois sockets ligados e um de escuta.", 1),
      row("UDP recebe os dois pedidos num só socket.", 2),
    ],
    [
      "O servidor já aceitou os dois clientes TCP e continua à escuta. Em UDP usa um socket local simples, sem o associar a nenhum cliente em particular. Quantos sockets existem em B para cada protocolo? Antes de contares, procura o campo que muda entre os dois pedidos TCP.",
      "Uma ligação TCP fica identificada pelos dois pares de endereço e porta. É o que se chama um quádruplo. Aqui só a porta de origem muda e isso basta para distinguir as duas ligações. Ao contar os sockets do servidor, soma ainda o de escuta. São três.",
      "No caso UDP descrito, basta o endereço e a porta locais para encontrar o socket. O servidor recebe a origem com cada datagrama e sabe a quem responder. A porta nove mil pode existir em ambos os protocolos porque o IP indica primeiro qual deles vai tratar o pacote.",
    ],
  ),
  s(
    "Quanto cabe num segmento?",
    [
      row("Um <b>segmento</b> TCP junta um cabeçalho aos dados."),
      fig(
        314,
        "Limite de 1500 bytes para um pacote IPv4 com dois cabeçalhos de 20 bytes.",
        txt(840, 40, "Pacote IPv4 · 1500 bytes"),
        line(60, 94, 1620, 94),
        line(60, 77, 60, 111),
        line(1620, 77, 1620, 111),
        ...["IP · 20", "TCP · 20", "Dados · 1460"].map((t, i) =>
          at(
            i === 2 ? 1 : 0,
            box(
              60 + 300 * i,
              136,
              i === 2 ? 960 : 300,
              144,
              i === 2 ? "green" : "blue",
            ),
            txt(i === 2 ? 1140 : 210 + 300 * i, 208, t),
          ),
        ),
      ),
      eq("1500 − 20 − 20 = 1460 bytes", 1),
      row("<b>MSS</b> é o limite de dados TCP por segmento.", 1),
    ],
    [
      "A aplicação pode escrever um ficheiro inteiro. O TCP divide a sequência em partes e acrescenta um cabeçalho a cada parte. O IP envolve cada segmento com o seu próprio cabeçalho. Supõe que pelo caminho cabem pacotes IP de mil e quinhentos bytes sem fragmentação e que usamos IPv4 e TCP sem opções. Cada cabeçalho ocupa vinte bytes. O desenho separa os campos para os conseguires ler.",
      "Sobram mil quatrocentos e sessenta bytes de dados. A sigla MSS vem de Maximum Segment Size. Apesar do nome, conta apenas os dados. Cada extremo pode anunciar quanto aceita receber por segmento. Neste exemplo admitimos que o destinatário aceita pelo menos estes mil quatrocentos e sessenta bytes. Um limite menor no destino também teria de ser respeitado.",
    ],
  ),
  q(
    "Em quantos pacotes vai o ficheiro?",
    [
      row("3 500 B de dados · MSS de 1 460 B · 40 B de cabeçalhos por pacote."),
      fig(
        195,
        "Divisão dos dados do ficheiro por segmentos TCP.",
        at(
          1,
          ...[1460, 1460, 580].map((n, i) => {
            const x = 14 + i * 680;
            return (
              box(x, 22, n * 0.45, 142, i === 2 ? "orange" : "blue") +
              txt(x + n * 0.225, 93, String(n))
            );
          }),
        ),
      ),
      eq("3500 − 2 × 1460 = 580 bytes", 1),
      eq("3500 + 3 × 40 = 3620 bytes", 2),
      row("O último pacote IP ocupa 620 bytes.", 2),
    ],
    [
      "A ligação já está aberta. O emissor enche cada segmento tanto quanto pode, sem perdas. Quantos pacotes IP são precisos, quantos bytes ocupa o último e quantos bytes passam ao todo no sentido do ficheiro? Limita a conta aos pacotes que transportam o ficheiro, incluindo os cabeçalhos TCP e IP.",
      "Dois segmentos cheios levam dois mil novecentos e vinte bytes. Sobram quinhentos e oitenta. Mesmo que o resto seja pequeno, precisas de um terceiro segmento. O limite de mil quatrocentos e sessenta já se refere a dados, por isso não retires os cabeçalhos outra vez.",
      "Cada um dos três pacotes acrescenta quarenta bytes. São cento e vinte bytes a mais. Podes conferir o total somando dois pacotes de mil e quinhentos e um de seiscentos e vinte.",
    ],
  ),
  s(
    "O primeiro e o próximo byte",
    [
      row(
        "<b>SEQ</b> indica a posição do primeiro byte de dados. <b>ACK</b> indica o próximo byte esperado em ordem.",
      ),
      fig(
        309,
        "O segmento começa em 30 e transporta os bytes 30 a 34. O próximo esperado é 35.",
        ...Array.from({ length: 6 }, (_, i) =>
          at(
            i === 5 ? 1 : 0,
            box(125 + 240 * i, 97, 225, 120, i === 5 ? "green" : "blue"),
            txt(237 + 240 * i, 157, String(30 + i), "ink", 58),
          ),
        ),
        txt(237, 45, "SEQ", "blue"),
        at(
          1,
          txt(1437, 45, "ACK", "green"),
          txt(719, 267, "5 bytes recebidos por ordem", "blue"),
        ),
      ),
      eq("SEQ 30 + 5 bytes → ACK 35", 1),
    ],
    [
      "Para saber o que falta, o TCP numera os bytes. SEQ abrevia sequence number, o número de sequência. O primeiro byte deste segmento tem o número trinta. Se o segmento traz cinco bytes, conta comigo a partir de trinta, incluindo o próprio trinta. O último é o trinta e quatro. Supõe que o recetor já tinha tudo até ao vinte e nove.",
      "O recetor envia uma confirmação, em inglês acknowledgement, abreviada para ACK. Pede o trinta e cinco porque já recebeu tudo o que vem antes. Dizemos que a confirmação é cumulativa. Se uma confirmação anterior se perder, esta também cobre esses bytes. Os dois campos têm trinta e dois bits cada. Nos nossos exemplos ficamos longe do ponto em que a numeração volta a zero.",
    ],
  ),
  escolha(
    "O servidor vê duas ligações?",
    "Dois portáteis partilham um IP público e usam a porta local 5100. Ambos se ligam por TCP à porta 443 do mesmo servidor. Que portas distinguem as duas ligações no servidor?",
    [
      "As duas de destino",
      "As duas de origem",
      "As de ambos os lados",
      "Podem coincidir todas",
    ],
    "B",
    "Os dois IP e a porta TCP de destino coincidem.",
    [
      "Imagina que paraste uma captura à entrada do servidor. Só te interessam segmentos dos portáteis para o servidor. Os dois utilizadores escolheram a mesma porta dentro de casa. Que diferença é obrigatória na captura para separar as conversas?",
      "O router traduziu os dois endereços privados para o mesmo endereço público. O IP do servidor também é comum. As duas ligações chegam ao mesmo serviço na porta quatrocentos e quarenta e três. Escreve estes três valores nas duas linhas.",
      "Falta a porta de origem que aparece na Internet. Tem de ser diferente. O router pode manter cinco mil e cem para um cliente e atribuir outro número ao segundo. No regresso, é a porta de destino de cada resposta que lhe permite desfazer essa tradução.",
    ],
  ),
  s(
    "Abrir em três mensagens",
    [
      row(
        "<b>SYN</b> sincroniza os números iniciais. Cada sentido tem o seu contador.",
      ),
      troca(
        "A inicia com 100, B inicia com 700 e cada um confirma o início do outro.",
        [
          [0, "ida", "SYN     SEQ 100"],
          [1, "volta", "SYN + ACK     SEQ 700     ACK 101"],
          [2, "ida", "ACK     SEQ 101     ACK 701"],
        ],
      ),
      row("Um SYN ocupa uma posição. Um ACK puro ocupa zero.", 2),
    ],
    [
      "Lê o tempo de cima para baixo. A quer abrir uma ligação. Ativa um bit de controlo, a que chamamos bandeira SYN, para sincronizar a numeração. Escolhe cem como número inicial e envia-o a B. Ainda não há dados. Precisamos de combinar dois pontos de partida, porque ambos poderão enviar dados.",
      "B confirma o cem pedindo cento e um. Aproveita a resposta para anunciar o seu próprio início, setecentos. Vês ACK duas vezes. A bandeira ACK diz que o campo de confirmação é válido. O valor desse campo diz o que B espera receber.",
      "A confirma o setecentos pedindo setecentos e um. Este acordo em três mensagens chama-se three-way handshake. Um ACK puro é uma confirmação sem dados nem outras bandeiras. A última mensagem só confirma. O primeiro byte de dados de A ainda terá o número cento e um.",
    ],
  ),
  q(
    "10 499 ou 10 500?",
    [
      row(
        "B espera o byte 10 000. Não há dados fora de ordem.<br>Chega um segmento com SEQ 10 000 e 500 B de dados.",
      ),
      row(
        "Que número tem o último byte? Que ACK sai de B? Qual é o próximo SEQ de dados novos de A?",
      ),
      eq("Último = 10 000 + 500 − 1 = 10 499", 1),
      eq("ACK de B = 10 500", 2),
      eq("Próximo SEQ de A = 10 500", 2),
    ],
    [
      "Estas três perguntas parecem iguais quando as lês à pressa. Experimenta primeiro resolvê-las num papel. O emissor A vai enviar mais dados, todos novos. O recetor B tinha recebido tudo até ao byte anterior a dez mil. Não há outros segmentos guardados à frente. Escreve as três respostas antes de comparar.",
      "Dez mil já conta como o primeiro dos quinhentos bytes. Para chegares ao último, só andas quatrocentas e noventa e nove posições. O último byte é o dez mil quatrocentos e noventa e nove.",
      "B pede o byte seguinte. A também vai começar aí o próximo segmento novo. Os dois valores coincidem aqui por razões diferentes. Um descreve o que chegou por ordem a B e o outro descreve o que A já enviou. Basta perder um segmento para essa coincidência desaparecer.",
    ],
  ),
  s(
    "Uma seta, dois sentidos",
    [
      row(
        "Depois da abertura, A começa em 101 e B em 701. <b>Len</b> indica o número de bytes de dados.",
      ),
      troca(
        "B confirma 80 bytes e envia 30 no mesmo segmento. A confirma os 30.",
        [
          [0, "ida", "SEQ 101     ACK 701     Len 80"],
          [1, "volta", "SEQ 701     ACK 181     Len 30"],
          [2, "ida", "SEQ 181     ACK 731     Len 0"],
        ],
      ),
      row("A confirmação pode ir à boleia dos dados.", 1),
    ],
    [
      "Retomemos os números da abertura. Cada seta pode contar duas histórias. O SEQ fala dos dados que vão no sentido da seta. O ACK fala dos dados que chegaram no sentido contrário. Len vem de length, o comprimento dos dados. A envia oitenta bytes a partir de cento e um. B ainda não enviou dados.",
      "B recebe tudo até cento e oitenta. Tem uma resposta de trinta bytes pronta e inclui nela a confirmação cento e oitenta e um. O primeiro byte da resposta é setecentos e um, porque pertence à sequência de B. A esta confirmação à boleia chama-se piggybacking.",
      "A recebe os trinta bytes e pede setecentos e trinta e um. Como a confirmação vai vazia, A continua com cento e oitenta e um disponível para enviar dados.",
    ],
  ),
  q(
    "Que campos faltam na captura?",
    [
      row("Tudo chega por ordem. O último ACK vai vazio."),
      table([
        ["Sentido", "SEQ", "ACK", "Len"],
        ["A → B", "900", "400", "120"],
        ["B → A", "?", "?", "45"],
        ["A → B", "?", "?", "0"],
      ]),
      eq("B → A     SEQ 400     ACK 1020", 1),
      eq("A → B     SEQ 1020     ACK 445", 2),
    ],
    [
      "Uma captura é um registo dos pacotes observados num ponto da rede. Neste excerto, o primeiro ACK diz que A espera o byte quatrocentos de B. Os dois extremos têm tudo em ordem e não há outros dados por confirmar no início. Tapa mentalmente a coluna do ACK e segue primeiro os bytes de A. Depois repete para B. Que quatro números obténs?",
      "A envia cento e vinte bytes a partir de novecentos. B pede mil e vinte. Para responder, B usa o quatrocentos que A já esperava. Se puseste mil e vinte no SEQ de B, trocaste as sequências.",
      "B enviou quarenta e cinco bytes. A pede quatrocentos e quarenta e cinco. O seu próprio SEQ continua em mil e vinte. Esta última linha não acrescenta dados.",
    ],
  ),
  s(
    "Um buraco na sequência",
    [
      troca(
        "Perde-se o segmento 200. B guarda o 300, repete ACK 200 e depois confirma até 399.",
        [
          [0, "perda", "SEQ 200     Len 100"],
          [0, "ida", "SEQ 300     Len 100"],
          [1, "volta", "ACK 200     faltam os bytes 200 a 299"],
          [2, "ida", "SEQ 200     Len 100     retransmissão"],
          [2, "volta", "ACK 400"],
        ],
      ),
      row("B guarda o que chega fora de ordem."),
    ],
    [
      "B já recebeu os bytes até cento e noventa e nove e enviou ACK duzentos. A manda dois segmentos de cem bytes. O primeiro perde-se, como indica a cruz. O segundo chega. Neste exemplo o recetor tem espaço e guarda o segundo segmento. Consegue entregar esses bytes à aplicação sem quebrar a ordem?",
      "Ainda não. O primeiro byte em falta continua a ser o duzentos. B repete a confirmação. É um ACK duplicado. Se na abertura combinaram usar confirmações seletivas, ou SACK, B pode ainda indicar que guardou os bytes de trezentos a trezentos e noventa e nove. O ACK cumulativo continua a ser duzentos.",
      "Quando A volta a enviar o segmento em falta, usa os números originais. B fica com tudo até trezentos e noventa e nove e pode avançar diretamente para ACK quatrocentos. A não precisou de repetir o segundo segmento.",
    ],
  ),
  q(
    "Perdeu-se o ACK. E agora?",
    [
      row(
        "B espera 600. Os dois segmentos chegam por ordem. O primeiro ACK perde-se no regresso.",
      ),
      table(
        [
          ["Sentido", "O que foi enviado", "Resultado"],
          ["A → B", "SEQ 600, Len 80", "Entregue"],
          ["B → A", "ACK 680", "Perdido"],
          ["A → B", "SEQ 680, Len 50", "Entregue"],
          ["B → A", "ACK 730", "Entregue a tempo"],
        ],
        [0, 0, 0, 0, 1],
      ),
      row("A pode dar os 130 bytes por confirmados.", 2),
    ],
    [
      "Desta vez o que desaparece é uma confirmação. A pode ter vários segmentos enviados antes de saber se chegaram. B envia uma confirmação por segmento e a segunda chega a A antes de acabar o prazo para voltar a enviar dados. Que número leva essa segunda confirmação? Há algum segmento que A ainda precise de repetir?",
      "O primeiro segmento ocupa os bytes de seiscentos até seiscentos e setenta e nove. B recebeu-os todos. Depois recebe mais cinquenta a partir de seiscentos e oitenta. O primeiro que lhe falta é o setecentos e trinta.",
      "A recebe ACK setecentos e trinta. Subtrai seiscentos e obtém cento e trinta bytes confirmados de uma vez. O ACK que se perdeu já não faz falta. Ter uma lacuna na lista de confirmações é diferente de ter uma lacuna nos dados.",
    ],
  ),
  s(
    "Quando repetir um segmento?",
    [
      row("Aguarda-se um ACK superior a 200."),
      fig(
        365,
        "Após a confirmação inicial, três repetições de ACK 200 permitem reenviar antes do prazo.",
        line(74, 204, 1605, 204, "muted"),
        txt(75, 319, "tempo →", "muted", 42, "start"),
        ...[0, 1, 2, 3].map((i) =>
          at(
            i === 0 ? 0 : 1,
            box(75 + 296 * i, 25, 244, 99, i ? "orange" : "blue"),
            txt(197 + 296 * i, 75, "ACK 200", i ? "orange" : "blue", 41),
            arrow(
              197 + 296 * i,
              126,
              197 + 296 * i,
              204,
              i ? "orange" : "blue",
            ),
            txt(197 + 296 * i, 252, i ? "dup. " + i : "inicial", "ink", 39),
          ),
        ),
        line(1505, 18, 1505, 263, "red", 5, true),
        txt(1505, 315, "Prazo", "red"),
        at(1, txt(1085, 318, "Reenviar", "orange")),
      ),
      row("Se o prazo expirar primeiro, há um <i>timeout</i>.", 0),
      row("Três ACK duplicados permitem a retransmissão rápida.", 1),
    ],
    [
      "O emissor mantém um temporizador para os dados mais antigos ainda por confirmar. Se o prazo terminar sem que a confirmação avance, ocorre um timeout. O TCP volta a enviar o segmento mais antigo em falta. Se se perdeu o último segmento de uma transferência, pode mesmo ser preciso esperar pelo temporizador. Não há dados a seguir que denunciem a lacuna.",
      "Agora supõe que chegaram três segmentos depois da lacuna. Cada um fez B repetir o mesmo ACK, sem mudar a janela anunciada, ou seja, o espaço que B oferece para receber. No TCP clássico, a terceira repetição permite agir antes de o prazo acabar. Conta quatro ocorrências do valor duzentos, a original e mais três. É uma forte indicação de perda, embora uma troca de ordem também a possa provocar.",
    ],
  ),
  s(
    "Fechar um sentido de cada vez",
    [
      row("A bandeira <b>FIN</b> assinala o fim dos dados de quem a envia."),
      troca(
        "A termina a escrita, B confirma, envia ainda 20 bytes e termina. A confirma tudo.",
        [
          [0, "ida", "FIN + ACK     SEQ 500     ACK 900"],
          [1, "volta", "ACK     SEQ 900     ACK 501"],
          [1, "volta", "FIN + ACK     SEQ 900     ACK 501     Len 20"],
          [2, "ida", "ACK     SEQ 501     ACK 921"],
        ],
      ),
    ],
    [
      "Uma ligação TCP tem dois sentidos. Imagina que A acabou de enviar um pedido e quer dizer que não vai escrever mais nada. Pode fechar apenas o envio e continuar a ler. A bandeira FIN marca esse fim. O primeiro segmento do desenho não leva dados. Tal como o SYN, o FIN ocupa uma posição.",
      "B confirma quinhentos e um. Ainda pode responder e decide juntar o seu próprio FIN aos últimos vinte bytes. O ACK anterior, que ia vazio, deixou o novecentos livre. Os dados ocupam as posições novecentos a novecentos e dezanove. O FIN vem a seguir.",
      "A confirma novecentos e vinte e um. Quem iniciou este fecho conserva o estado da ligação algum tempo, na fase chamada TIME_WAIT. Se a última confirmação se perder e B repetir o FIN, A ainda pode confirmá-lo.",
    ],
  ),
  q(
    "Falta um byte no ficheiro?",
    [
      row("Números relativos. Que ACK envia B no fim?"),
      table(
        [
          ["Sentido", "Bandeiras", "SEQ", "ACK", "Len"],
          ["A → B", "SYN", "0", "·", "0"],
          ["B → A", "SYN + ACK", "0", "1", "0"],
          ["A → B", "ACK", "1", "1", "300"],
          ["A → B", "FIN + ACK", "301", "1", "0"],
          ["B → A", "ACK", "1", "302", "0"],
        ],
        [0, 0, 0, 0, 0, 1],
      ),
      eq("302 − 1 − 1 = 300 bytes", 2),
    ],
    [
      "O Wireshark, a ferramenta de captura do laboratório, pode mostrar números relativos. Subtrai o início de cada sequência para que ambas comecem em zero. Aqui os primeiros dados seguem logo com a terceira mensagem da abertura. Se B confirmar tudo de uma vez, que ACK vai enviar? Quantos bytes deve encontrar no ficheiro?",
      "O SYN de A gastou a posição zero. Os trezentos bytes ocupam as posições de um a trezentos. O FIN usa a posição trezentos e um. O próximo valor esperado é trezentos e dois.",
      "Para recuperar a quantidade de dados a partir do avanço total da sequência, desconta uma posição por cada SYN e FIN de A. Sobram exatamente trezentos bytes. Nenhum deles se perdeu. Os controlos de B pertencem à outra sequência.",
    ],
  ),
  q(
    "Um ficheiro, quantas ligações?",
    [
      row("Por <b>FTP</b>, o cliente A pede um ficheiro a B."),
      table([
        ["Origem", "Destino", "Conteúdo"],
        ["A · 51001", "B · 21", "Pedido de porta para dados"],
        ["A · 51002", "B · 49000", "SYN"],
        ["B · 49000", "A · 51002", "Dados do ficheiro"],
        ["B · 21", "A · 51001", "Transferência concluída"],
      ]),
      row("Controlo na porta 21. Dados na porta 49000.", 1),
      row("Segue cada ligação nos dois sentidos.", 2),
    ],
    [
      "Na experiência seis do laboratório, o cliente descarrega um ficheiro por FTP, de File Transfer Protocol. Este excerto inventado mostra apenas quatro momentos da comunicação TCP. Cada linha junta o nome da máquina à porta usada. Agrupa as linhas que pertencem à mesma ligação. Quantas ligações encontras? Qual escolherias para estudar a transferência dos bytes do ficheiro?",
      "As linhas um e quatro usam o mesmo par de extremos em sentidos opostos. É a ligação de controlo. Para os dados, o servidor indicou uma segunda porta e o cliente abriu outra ligação. É o modo passivo do FTP. A porta quarenta e nove mil vale apenas para este exemplo.",
      "No Wireshark, escolhe um pacote com dados do ficheiro e usa a opção de seguir o fluxo TCP. Confere as portas, localiza a abertura e procura o fecho. Só depois interpreta os números de sequência dessa ligação.",
    ],
  ),
  pausa(
    "O que falta na captura?",
    [
      row(
        "B espera o byte 501. Guarda os dados fora de ordem e responde logo a cada chegada. Preenche os três ACK e conta os bytes de dados distintos.",
      ),
      table([
        ["Chega a B", "SEQ", "Len", "ACK de B"],
        ["Dados", "701", "100", '<span data-show="1">501</span>'],
        ["Dados", "501", "250", '<span data-show="2">801</span>'],
        ["FIN sem dados", "801", "0", '<span data-show="3">802</span>'],
      ]),
      row("Os bytes de 701 a 750 chegaram duas vezes.", 2),
      eq("300 bytes de dados · ACK final 802", 3),
    ],
    [
      "Esta captura tem um pormenor que se perde facilmente. Desenha três linhas com os intervalos de bytes abrangidos por cada segmento. B confirma cada chegada. Quero três números de confirmação e o tamanho dos dados recebidos sem repetições.",
      "O primeiro segmento traz os bytes setecentos e um a oitocentos. B guarda-os, mas continua à espera de quinhentos e um. Por isso, a primeira resposta tem ACK quinhentos e um.",
      "Agora chegam os bytes quinhentos e um a setecentos e cinquenta. Os últimos cinquenta já lá estavam. Junto as duas faixas e tenho tudo desde quinhentos e um até oitocentos. O próximo é oitocentos e um.",
      "O FIN ocupa uma posição, pelo que o último ACK é oitocentos e dois. No ficheiro só contam os trezentos bytes distintos. Somar os dois comprimentos daria mais cinquenta. Subtrair quinhentos e um ao último ACK daria mais um, o FIN.",
    ],
  ),
];
