import React from "react";
import { ServerErrorPage, HttpErrorCode } from "./ServerErrorPage";

interface NotFoundProps {
  code?: HttpErrorCode;
  reason?: string;
}

const NotFound: React.FC<NotFoundProps> = ({ code = 404, reason }) => {
  return <ServerErrorPage code={code} reason={reason} />;
};

export default NotFound;
