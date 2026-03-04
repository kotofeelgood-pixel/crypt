<?php

namespace App\Lotok\Smev\Requests;

class SendPayment extends InitialRequest
{

    public function invoke(SendPaymentDto $dto): MessageId
    {
        // есть внутренняя подпись - делается так же как основная, только по record
        $recordContent = '<MessagePrimaryContent><ns1:ImportChargesRequest Id="K_47727071-f75d-4f9f-9d6c-9b14dfb0a2aa" senderIdentifier="30cd0d" senderRole="2"  timestamp="' . date('c') . '" xmlns:ns1="urn://roskazna.ru/gisgmp/xsd/services/import-charges/2.6.0" xmlns:ns2="http://roskazna.ru/gisgmp/xsd/Package/2.6.0" xmlns:ns3="http://roskazna.ru/gisgmp/xsd/Organization/2.6.0" xmlns:ns4="http://roskazna.ru/gisgmp/xsd/Common/2.6.0" xmlns:ns5="http://roskazna.ru/gisgmp/xsd/Charge/2.6.0"><ns2:ChargesPackage><ns2:ImportedCharge Id="K_d4e0befa-3ad9-4a9e-b433-17a2d00079df" billDate="' . date('c') . '"  kbk="' . $dto->kbk . '" oktmo="' . $dto->oktmo . '" originatorId="30d1a5"  purpose="' . $dto->purpose . '" supplierBillID="' . $dto->uin . '" totalAmount="' . $dto->amount . '"><ns3:Payee inn="' . $dto->inn . '" kpp="' . $dto->kpp . '" name="' . $dto->payee . '"><ns4:OrgAccount accountNumber="' . $dto->paymentAccount . '"><ns4:Bank bik="' . $dto->bik . '"  correspondentBankAccount="' . $dto->correspondentAccount . '" name="' . $dto->bank . '"/></ns4:OrgAccount></ns3:Payee><ns5:Payer payerIdentifier="' . $dto->payerIdentifier . '" payerName="' . $dto->payerName . '"/><ns5:BudgetIndex paytReason="0" status="24" taxDocDate="0" taxDocNumber="0" taxPeriod="0"/></ns2:ImportedCharge> </ns2:ChargesPackage></ns1:ImportChargesRequest></MessagePrimaryContent>';
        $digestValue = $this->crypt->digest($recordContent);
        $signedInfo = '<ds:SignedInfo><ds:CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/><ds:SignatureMethod Algorithm="urn:ietf:params:xml:ns:cpxmlsec:algorithms:gostr34102012-gostr34112012-256"/><ds:Reference URI="#K_d4e0befa-3ad9-4a9e-b433-17a2d00079df"><ds:Transforms><ds:Transform Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/><ds:Transform Algorithm="urn://smev-gov-ru/xmldsig/transform"/></ds:Transforms><ds:DigestMethod Algorithm="urn:ietf:params:xml:ns:cpxmlsec:algorithms:gostr34112012-256"/><ds:DigestValue>' . $digestValue . '</ds:DigestValue></ds:Reference></ds:SignedInfo>';
        $signature = $this->crypt->sign($signedInfo);
        $certificateValue = $this->crypt->getCert();

        $this->crypt->verifySign($certificateValue, $signature, $signedInfo);
        // возможно тут нужна проверка подписи $this->crypt->verifySign($certificateValue, $signature, $signedInfo);
        // тут уже подписывать похоже не нужно, просто собрать
        $requestData = '<?xml version="1.0" encoding="UTF-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Header/><soap:Body><ns0:SendRequestRequest xmlns:ns0="urn://x-artefacts-smev-gov-ru/services/message-exchange/types/1.2" xmlns="urn://x-artefacts-smev-gov-ru/services/message-exchange/types/basic/1.2"><ns0:SenderProvidedRequestData Id="K_45275501-818a-4f06-b1cb-4cd290b87606"><ns0:MessageID>' . $this->messageId . '</ns0:MessageID>' . $recordContent . '<PersonalSignature xmlns="urn://x-artefacts-smev-gov-ru/services/message-exchange/types/1.2"><ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#" Id="c243a525-200c-4e8b-a8fe-29969cccdbec">' . $signedInfo . '<ds:SignatureValue>' . $signature . '</ds:SignatureValue><ds:KeyInfo><ds:X509Data><ds:X509Certificate>' . $certificateValue . '</ds:X509Certificate></ds:X509Data></ds:KeyInfo></ds:Signature></PersonalSignature></ns0:SenderProvidedRequestData></ns0:SendRequestRequest></soap:Body></soap:Envelope>';

        file_put_contents(storage_path('logs/send-request.xml'), $requestData);

        $res = (new SmevTransport())->sendRequest($requestData);
        \Log::info($res);
        return new MessageId($this->messageId);

        $response = $this->sendRequest($requestData);
        $responseData = new ResponseData($response, 'MessageMetadata');

        $task = $this->insertGetTask(
            'ЗАГС \ Сведения из ЕГР ЗАГС о государственной регистрации перемены имени',
            $requestData,
            $responseData->getStatus(TaskStatus::REQUESTED)
        );

        $this->insertGetRequest(
            $task,
            new RequestData($requestData->getSendRequest(), 'SenderProvidedRequestData'),
            $responseData
        );

        return new MessageId($requestData->getMessageId());
    }
}
