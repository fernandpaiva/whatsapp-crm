namespace WhatsappCrm.Api.Models;

public enum MessageDirection
{
    Inbound,   // cliente -> empresa (veio do WhatsApp)
    Outbound   // empresa -> cliente (respondido pelo CRM)
}
